// Ultraviolet ships three codecs - plain, base64 and xor - and all three are
// reversible by anyone who knows which one is in use. With the stock xor codec
// a request path decodes to its destination with a three line function, so the
// target is readable straight off the wire without fingerprinting the site at
// all.
//
// This keys the transform and emits base64url instead, so the path is one
// opaque segment with no recoverable structure and no percent-encoding. The key
// ships to the client like the rest of the code, so this is obfuscation rather
// than secrecy: it stops passive inspection of request paths, not somebody who
// sits down and reads this file.
//
// Wrapped in an IIFE on purpose. The service worker imports this file twice
// under two different query strings, so anything declared at the top level with
// const or let would throw on the second import.
(() => {
  const KEY = "n7Qz2vLpX4mB9tRc";

  // XOR is its own inverse, so one routine covers both directions.
  const applyKey = bytes => {
    const out = new Uint8Array(bytes.length);
    for (let i = 0; i < bytes.length; i++) {
      out[i] = bytes[i] ^ (KEY.charCodeAt(i % KEY.length) & 0xff);
    }
    return out;
  };

  const toBase64Url = bytes => {
    let binary = "";
    // Chunked: data: URLs can be long enough to blow the argument limit.
    for (let i = 0; i < bytes.length; i += 0x8000) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    return btoa(binary)
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");
  };

  const fromBase64Url = text => {
    const normalized = text.replace(/-/g, "+").replace(/_/g, "/");
    const padding = (4 - (normalized.length % 4)) % 4;
    const binary = atob(normalized + "=".repeat(padding));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  };

  // Ultraviolet calls these on anything that looks like a URL, including values
  // that turn out not to be encoded at all, and it calls decodeUrl again from
  // its own catch block. Neither may throw.
  const encodeUrl = url => {
    if (!url) {
      return url;
    }
    try {
      return toBase64Url(applyKey(new TextEncoder().encode(String(url))));
    } catch {
      return url;
    }
  };

  const decodeUrl = encoded => {
    if (!encoded) {
      return encoded;
    }
    // A query string appended after the encoded segment is not part of the
    // payload - carry it across untouched, the same way the stock codec does.
    const [payload, ...search] = String(encoded).split("?");
    try {
      const url = new TextDecoder().decode(applyKey(fromBase64Url(payload)));
      return url + (search.length ? `?${search.join("?")}` : "");
    } catch {
      return encoded;
    }
  };

  self.__uv$config = {
    prefix: "/a/",
    bare: "/ca/",
    encodeUrl: encodeUrl,
    decodeUrl: decodeUrl,
    // handler and bundle are unchanged, so they keep their existing version
    // and stay cached. config and sw did change and are bumped, otherwise a
    // returning client could pair a cached codec with the new one.
    handler: "/assets/mathematics/handler.js?v=9-30-2024",
    bundle: "/assets/mathematics/bundle.js?v=9-30-2024",
    config: "/assets/mathematics/config.js?v=2026-08-17",
    sw: "/assets/mathematics/sw.js?v=2026-08-17",
  };
})();
