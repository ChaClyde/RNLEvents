<?php

namespace Tests\Feature\Rbac;

use App\Models\Office;
use App\Models\Role;
use App\Models\User;
use App\Models\VehicleBooking;
use App\Models\VehicleBookingAttachment;
use App\VehicleBookings\VehicleBookingSlip;
use Barryvdh\DomPDF\Facade\Pdf;
use Database\Seeders\RoleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class VehicleBookingSlipLetterTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_slip_keeps_one_document_and_adds_the_letter_after_it(): void
    {
        Storage::fake('vehicle_booking_attachments');

        $office = Office::create([
            'office_code' => 'SLP',
            'office_name' => 'Slip Office',
            'status' => 'active',
            'is_deleted' => false,
        ]);
        $this->seed(RoleSeeder::class);
        $role = Role::where('slug', Role::FACULTY_STAFF)->firstOrFail();
        $user = User::create([
            'first_name' => 'Slip',
            'last_name' => 'Requester',
            'email' => 'slip-requester@example.com',
            'username' => 'sliprequester',
            'password' => Hash::make('password'),
            'office_id' => $office->office_id,
            'role_id' => $role->role_id,
            'account_status' => 'Active',
            'is_deleted' => false,
        ]);
        $booking = VehicleBooking::create([
            'requested_by_user_id' => $user->user_id,
            'office_id' => $office->office_id,
            'requested_by' => 'Slip Requester',
            'email' => $user->email,
            'tel_number' => '1234567',
            'destination' => 'City Hall',
            'purpose' => 'Letter trip',
            'travel_date' => now()->toDateString(),
            'departure_time' => '09:00',
            'expected_return_date' => now()->toDateString(),
            'expected_return_time' => '11:00',
            'passenger_count' => 2,
            'status' => 'pending',
            'approval_stage' => 'office_head',
            'is_deleted' => false,
        ]);

        $plain = VehicleBookingSlip::response($booking, 'inline')->getContent();
        $plainPages = $this->pageCount($plain);
        $this->assertGreaterThan(0, $plainPages);

        $this->attach($booking, $user, 'letter.png', 'image/png', base64_decode(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
        ));
        $booking->unsetRelation('attachments');
        $withImage = VehicleBookingSlip::response($booking->fresh(), 'inline')->getContent();
        $this->assertSame($plainPages + 1, $this->pageCount($withImage));

        $letterPdf = Pdf::loadHTML('<p>Attached request letter</p>')->setPaper('a4')->output();
        $booking->attachments()->delete();
        $this->attach($booking, $user, 'letter.pdf', 'application/pdf', $letterPdf);
        $booking->unsetRelation('attachments');
        $withPdf = VehicleBookingSlip::response($booking->fresh(), 'inline')->getContent();
        $this->assertSame($plainPages + 1, $this->pageCount($withPdf));
    }

    private function attach(VehicleBooking $booking, User $user, string $name, string $mime, string $bytes): void
    {
        $path = $booking->vehicle_booking_id.'/'.$name;
        Storage::disk('vehicle_booking_attachments')->put($path, $bytes);

        VehicleBookingAttachment::create([
            'vehicle_booking_id' => $booking->vehicle_booking_id,
            'uploaded_by' => $user->user_id,
            'original_filename' => $name,
            'stored_path' => $path,
            'mime_type' => $mime,
            'file_size' => strlen($bytes),
            'attachment_type' => VehicleBookingAttachment::TYPE_LETTER,
        ]);
    }

    private function pageCount(string $pdf): int
    {
        preg_match_all('/\/Type\s*\/Page(?!s)/', $pdf, $pages);

        return count($pages[0]);
    }
}
