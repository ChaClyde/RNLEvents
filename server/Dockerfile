FROM php:8.4-cli

WORKDIR /app

RUN apt-get update && apt-get install -y \
    git unzip libzip-dev \
    && docker-php-ext-install pdo pdo_mysql zip

COPY --from=composer:latest /usr/bin/composer /usr/bin/composer

COPY server/ .

RUN composer install --no-dev --optimize-autoloader

# Optimize Laravel (config, route, view clear)
RUN php artisan config:clear \
    && php artisan route:clear \
    && php artisan view:clear \
    && php artisan event:clear || true

CMD php artisan storage:link || true && \
    php artisan serve --host=0.0.0.0 --port=$PORT