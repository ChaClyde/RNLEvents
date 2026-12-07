<?php

namespace App\Audit;

use Illuminate\Database\Eloquent\Model;

class AuditObserver
{
    public function created(Model $model): void
    {
        AuditLogger::created($model);
    }

    public function updated(Model $model): void
    {
        AuditLogger::updated($model);
    }

    public function deleted(Model $model): void
    {
        AuditLogger::deleted($model);
    }
}
