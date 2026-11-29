<?php

/**
 * Whether the browser's If-None-Match names this ETag. Apache's mod_deflate adds "-gzip" to the ETag of a
 * compressed response, and a proxy may mark it weak (W/), so both are ignored.
 */
function etagMatches(string $ifNoneMatch, string $etag): bool
{
    $normalize = fn(string $tag) => preg_replace('/-gzip"$/', '"', preg_replace('#^W/#', '', trim($tag)));
    foreach (explode(',', $ifNoneMatch) as $candidate) {
        if (trim($candidate) === '*' || $normalize($candidate) === $normalize($etag)) return true;
    }
    return false;
}
