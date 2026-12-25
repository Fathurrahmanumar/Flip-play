<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\MediaController;
use App\Http\Controllers\PenggunaController;
use Illuminate\Support\Facades\Route;

// Autentikasi JWT
Route::prefix('auth')->group(function () {
    // Public auth routes
    Route::post('register', [AuthController::class, 'register']);
    Route::post('login', [AuthController::class, 'login']);

    // Protected auth routes
    Route::middleware('auth:api')->group(function () {
        Route::get('me', [AuthController::class, 'me']);
        Route::post('logout', [AuthController::class, 'logout']);
    });
});

// Public catalog routes (siapa saja boleh melihat daftar dan detail media)
Route::apiResource('media', MediaController::class)
    ->only(['index', 'show'])
    ->parameters(['media' => 'media']);

// Protected routes (wajib login menggunakan JWT)
Route::middleware('auth:api')->group(function () {
    // Pengguna & koleksi
    Route::apiResource('pengguna', PenggunaController::class)
        ->only(['index', 'show', 'store'])
        ->parameters(['pengguna' => 'pengguna']);

    Route::get('pengguna/{pengguna}/koleksi', [PenggunaController::class, 'koleksi']);
    Route::post('pengguna/{pengguna}/koleksi', [PenggunaController::class, 'tambahMedia']);
    Route::delete('pengguna/{pengguna}/koleksi/{media}', [PenggunaController::class, 'hapusMedia']);

    // Creator-only routes (hanya role creator)
    Route::middleware('role:creator')->group(function () {
        // Creator Studio: seluruh operasi CRUD konten hanya untuk role creator
        Route::prefix('creator-studio')->name('creator-studio.')->group(function () {
            Route::apiResource('media', MediaController::class)
                ->parameters(['media' => 'media']);
        });

        // Operasi write pada /api/media juga dibatasi hanya untuk creator
        Route::apiResource('media', MediaController::class)
            ->except(['index', 'show'])
            ->parameters(['media' => 'media']);
    });
});
