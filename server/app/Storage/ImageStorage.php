<?php

namespace App\Storage;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

final class ImageStorage
{
    /**
     * Save an image on the default disk.
     * FILESYSTEM_DISK=s3 stores the returned path as an object key in AWS_BUCKET.
     */
    public static function store(UploadedFile $file, string $directory): string|false
    {
        $filename = time().'_'.uniqid().'.'.$file->getClientOriginalExtension();

        return $file->storeAs($directory, $filename, config('filesystems.default'));
    }

    public static function disk(?string $path, string $legacyDisk): string
    {
        $normalized = str_replace('\\', '/', (string) $path);

        if (str_starts_with($normalized, 'img/')) {
            return (string) config('filesystems.default');
        }

        return $legacyDisk;
    }

    public static function delete(?string $path, string $legacyDisk): void
    {
        if ($path === null || $path === '') {
            return;
        }

        Storage::disk(self::disk($path, $legacyDisk))->delete($path);
    }
}
