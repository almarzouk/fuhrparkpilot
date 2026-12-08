<?php

return [
    // Read-only demo accounts are always read-only; DEMO_MODE additionally enables the nightly reset
    // and the demo banner texts in mails.
    'demo_mode' => (bool) env('DEMO_MODE', false),
    'demo_reset_at' => env('DEMO_RESET_AT', '04:10'), // Europe/Berlin
    'demo_password' => 'FuhrparkPilot-Demo-2026',
    // Password of the writable (private) accounts the seeder creates. Never committed.
    'seed_private_password' => env('SEED_PRIVATE_PASSWORD'),
    'frontend_url' => env('FRONTEND_URL', 'http://localhost:3860'),
    'upload_max_kb' => 5120,
];
