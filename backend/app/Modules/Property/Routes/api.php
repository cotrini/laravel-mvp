<?php

use App\Http\Middleware\AuthenticateFirebaseToken;
use App\Modules\Property\Http\Controllers\LocationCatalogController;
use App\Modules\Property\Http\Controllers\PropertyApiController;
use App\Modules\Property\Http\Controllers\PropertyWebController;
use App\Modules\Property\Http\Controllers\VideoAssemblyController;
use Illuminate\Support\Facades\Route;

Route::get('/properties', [PropertyApiController::class, 'index'])
    ->name('properties.index');
Route::get('/properties/{property}', [PropertyApiController::class, 'show'])
    ->whereNumber('property')
    ->name('properties.show');

Route::get('/location-catalog/departments', [LocationCatalogController::class, 'departments'])
    ->name('location-catalog.departments');
Route::get('/location-catalog/departments/{department}/cities', [LocationCatalogController::class, 'cities'])
    ->name('location-catalog.cities');
Route::get('/location-catalog/geocode', [LocationCatalogController::class, 'geocode'])
    ->middleware('throttle:30,1')
    ->name('location-catalog.geocode');

Route::middleware(AuthenticateFirebaseToken::class)->group(function (): void {
    Route::get('/my/properties', [PropertyApiController::class, 'mine'])
        ->name('properties.mine');
    Route::post('/properties', [PropertyWebController::class, 'store'])
        ->name('properties.store');
    Route::post('/properties/{id}/video', [PropertyWebController::class, 'storeVideo'])
        ->whereNumber('id')
        ->name('properties.video.store');
    Route::post('/properties/{property}/video-assembly', [VideoAssemblyController::class, 'store'])
        ->whereNumber('property')
        ->name('properties.video-assembly.store');
});
