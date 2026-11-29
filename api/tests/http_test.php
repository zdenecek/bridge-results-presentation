<?php

// php api/tests/http_test.php

require __DIR__ . '/../http.php';

$failures = 0;
foreach ([
    ['same tag', '"abc"', true],
    ['tag gzip added', '"abc-gzip"', true],
    ['weak tag', 'W/"abc"', true],
    ['one of several', '"x", "abc-gzip"', true],
    ['any', '*', true],
    ['other tag', '"abd"', false],
    ['nothing sent', '', false],
] as [$label, $header, $expected]) {
    $ok = etagMatches($header, '"abc"') === $expected;
    if (!$ok) $failures++;
    echo ($ok ? 'ok   ' : 'FAIL ') . "$label\n";
}

echo $failures ? "\n$failures FAILED\n" : "\nall passed\n";
exit($failures ? 1 : 0);
