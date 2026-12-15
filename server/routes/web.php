<?php

use App\Http\Controllers\Api\PasswordRecoveryController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

// Web middleware starts the session and writes the XSRF-TOKEN cookie.
// The Vercel app calls this through the /api proxy before email verification.
Route::get('/api/auth/forgot-password/csrf-cookie', [PasswordRecoveryController::class, 'csrfCookie']);
