"""Safe URL fetching and article extraction (stdlib HTML parsing only).

SSRF defences: http/https only, no embedded credentials, the hostname is
resolved and every resulting IP must be a public address, and redirects
are followed manually with the same validation on each hop.  (Residual
DNS-rebinding TOCTOU between resolution and connect is a known limitation
of this approach; a hardened deployment should pin resolved IPs.)
"""

from __future__ import annotations

import asyncio
import ipaddress
import socket
from dataclasses import dataclass
from html.parser import HTMLParser
from urllib.parse import urljoin, urlparse

import httpx

from app.schemas.verification import ArticleMetadata
from app.services.text_utils import extract_claims_heuristic

_MAX_REDIRECTS = 5
_MAX_BYTES = 3 * 1024 * 1024
_TIMEOUT_SECONDS = 15.0
_USER_AGENT = "VeritasAI/1.0 (+article verification fetcher)"


class UrlFetchError(Exception):
    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.status_code = status_code


@dataclass
class FetchedArticle:
    metadata: ArticleMetadata
    text: str
    final_url: str


def _is_public_ip(ip_text: str) -> bool:
    try:
        ip = ipaddress.ip_address(ip_text)
    except ValueError:
        return False
    return not (
        ip.is_private
        or ip.is_loopback
        or ip.is_link_local
        or ip.is_multicast
        or ip.is_reserved
        or ip.is_unspecified
    )


def _validate_url_shape(url: str) -> tuple[str, str]:
    """Return (hostname, domain) or raise UrlFetchError."""
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https"):
        raise UrlFetchError("URL must start with http:// or https://.")
    if parsed.username or parsed.password:
        raise UrlFetchError("URLs with embedded credentials are not allowed.")
    hostname = parsed.hostname
    if not hostname:
        raise UrlFetchError("URL does not contain a valid host.")
    hostname = hostname.rstrip(".").lower()
    if hostname in ("localhost",) or hostname.endswith((".local", ".internal")):
        raise UrlFetchError("URLs pointing to local or internal hosts are blocked.")
    # Literal IP hosts are checked directly.
    try:
        ipaddress.ip_address(hostname)
    except ValueError:
        pass
    else:
        if not _is_public_ip(hostname):
            raise UrlFetchError("URLs pointing to private or reserved IPs are blocked.")
    return hostname, hostname


async def _validate_resolved_ips(hostname: str) -> None:
    try:
        infos = await asyncio.to_thread(
            socket.getaddrinfo, hostname, None, proto=socket.IPPROTO_TCP
        )
    except (socket.gaierror, UnicodeError) as exc:
        raise UrlFetchError(
            "Could not resolve the URL's host.", status_code=502
        ) from exc
    if not infos:
        raise UrlFetchError("Could not resolve the URL's host.", status_code=502)
    for info in infos:
        ip_text = info[4][0]
        if not _is_public_ip(str(ip_text)):
            raise UrlFetchError(
                "URLs pointing to private or reserved IPs are blocked."
            )


_SKIP_TAGS = {
    "script", "style", "nav", "header", "footer", "aside", "form",
    "noscript", "svg", "button", "select", "textarea", "iframe",
}
_TEXT_TAGS = {"p", "h1", "h2", "h3", "h4", "li", "blockquote", "article", "main"}


class _ArticleParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.title_parts: list[str] = []
        self.meta: dict[str, str] = {}
        self.blocks: list[str] = []
        self._skip_depth = 0
        self._in_title = False
        self._current: list[str] | None = None
        self._current_tag: str | None = None

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        attr = {k.lower(): (v or "") for k, v in attrs}
        if tag == "meta":
            key = (attr.get("property") or attr.get("name") or "").lower()
            if key and attr.get("content"):
                self.meta.setdefault(key, attr["content"].strip())
            return
        if tag in _SKIP_TAGS:
            self._skip_depth += 1
            return
        if self._skip_depth:
            return
        if tag == "title":
            self._in_title = True
        elif tag in _TEXT_TAGS and self._current is None:
            self._current = []
            self._current_tag = tag

    def handle_endtag(self, tag: str) -> None:
        if tag in _SKIP_TAGS:
            self._skip_depth = max(0, self._skip_depth - 1)
            return
        if tag == "title":
            self._in_title = False
        if self._current is not None and tag == self._current_tag:
            text = " ".join("".join(self._current).split())
            if len(text) >= 30:
                self.blocks.append(text)
            self._current = None
            self._current_tag = None

    def handle_data(self, data: str) -> None:
        if self._skip_depth:
            return
        if self._in_title:
            self.title_parts.append(data)
        elif self._current is not None:
            self._current.append(data)


def _parse_article(html: str, domain: str) -> FetchedArticle:
    parser = _ArticleParser()
    try:
        parser.feed(html)
    except Exception:  # malformed HTML: use whatever was collected
        pass
    meta = parser.meta
    title = (
        meta.get("og:title")
        or " ".join("".join(parser.title_parts).split())
        or None
    )
    description = meta.get("og:description") or meta.get("description") or ""
    body = "\n\n".join(parser.blocks)
    text = body if len(body) >= 200 else (body + "\n\n" + description).strip()
    metadata = ArticleMetadata(
        title=title,
        publisher=meta.get("og:site_name") or domain,
        domain=domain,
        author=meta.get("author") or meta.get("article:author") or None,
        published_at=(
            meta.get("article:published_time")
            or meta.get("datepublished")
            or meta.get("date")
            or None
        ),
        length=len(text),
        claims_detected=len(extract_claims_heuristic(text, limit=20)),
    )
    return FetchedArticle(metadata=metadata, text=text, final_url="")


async def fetch_article(url: str) -> FetchedArticle:
    """Fetch and extract an article, or raise UrlFetchError (never fakes)."""
    current = url.strip()
    async with httpx.AsyncClient(
        timeout=_TIMEOUT_SECONDS, follow_redirects=False, trust_env=False
    ) as client:
        for _hop in range(_MAX_REDIRECTS + 1):
            hostname, domain = _validate_url_shape(current)
            await _validate_resolved_ips(hostname)
            try:
                async with client.stream(
                    "GET",
                    current,
                    headers={
                        "User-Agent": _USER_AGENT,
                        "Accept": "text/html,application/xhtml+xml,text/plain",
                    },
                ) as response:
                    if response.status_code in (301, 302, 303, 307, 308):
                        location = response.headers.get("location")
                        if not location:
                            raise UrlFetchError(
                                "The URL redirected without a destination.",
                                status_code=502,
                            )
                        current = urljoin(current, location)
                        continue
                    if response.status_code != 200:
                        raise UrlFetchError(
                            f"The page could not be fetched (HTTP "
                            f"{response.status_code}).",
                            status_code=502,
                        )
                    content_type = response.headers.get("content-type", "")
                    if content_type and not any(
                        kind in content_type
                        for kind in ("text/html", "xhtml", "text/plain")
                    ):
                        raise UrlFetchError(
                            "The URL does not point to a readable web page.",
                            status_code=422,
                        )
                    chunks: list[bytes] = []
                    total = 0
                    async for chunk in response.aiter_bytes():
                        total += len(chunk)
                        if total > _MAX_BYTES:
                            break
                        chunks.append(chunk)
                    raw = b"".join(chunks)
                    encoding = response.encoding or "utf-8"
            except httpx.TimeoutException as exc:
                raise UrlFetchError(
                    "Fetching the URL timed out.", status_code=502
                ) from exc
            except httpx.TransportError as exc:
                raise UrlFetchError(
                    "The URL could not be fetched.", status_code=502
                ) from exc

            html = raw.decode(encoding, errors="replace")
            article = _parse_article(html, domain)
            article.final_url = current
            if len(article.text.strip()) < 100:
                raise UrlFetchError(
                    "No readable article text could be extracted from this "
                    "URL. The page may require JavaScript or a login.",
                    status_code=422,
                )
            return article
    raise UrlFetchError("The URL redirected too many times.", status_code=502)
