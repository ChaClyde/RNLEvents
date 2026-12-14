<?php

namespace App\Messenger;

/**
 * Answers FilSched questions from the live booking rules.
 * It does not browse the web and does not invent campus facts.
 */
final class FilSchedAssistant
{
    public function reply(string $question): string
    {
        $text = trim($question);
        $lower = strtolower($text);

        if ($text === '') {
            return 'Ask me about booking a venue or a vehicle, approvals, charges, or messages.';
        }

        if (preg_match('/\b(hi|hello|hey|good morning|good afternoon|good evening)\b/', $lower)) {
            return 'Hello. I am the FilSched Guide. I can walk you through an event booking or a vehicle booking, and I can answer questions about approvals, charges, cancel, edit, and messages.';
        }

        if (preg_match('/\b(thank you|thanks|salamat)\b/', $lower)) {
            return 'You are welcome. Ask again any time you are filling a booking or checking where a request is waiting.';
        }

        if (preg_match('/\b(what can you do|help|who are you|what are you)\b/', $lower)) {
            return 'I guide FilSched. I can explain how to book a venue, how to book a vehicle, who approves each step, when you can edit or cancel, how fuel and wear and tear are computed, and how messages, group chats, and archive work. I answer from this system. I do not look up the open web.';
        }

        $best = null;
        $bestScore = 0;
        foreach ($this->topics() as $topic) {
            $score = 0;
            foreach ($topic['keys'] as $key) {
                if (str_contains($lower, $key)) {
                    $score += strlen($key);
                }
            }
            if ($score > $bestScore) {
                $bestScore = $score;
                $best = $topic['answer'];
            }
        }

        if ($best !== null && $bestScore >= 4) {
            return $best;
        }

        return 'I can answer questions about FilSched. Try one of these: How do I book a venue? How do I book a vehicle? Who approves a request? When can I edit or cancel? How are fuel and wear and tear computed? How do I start a group chat? I stay inside this system, so I will not guess an answer from outside the campus records.';
    }

    /**
     * @return list<array{keys: list<string>, answer: string}>
     */
    private function topics(): array
    {
        return [
            [
                'keys' => ['book a venue', 'book an event', 'event booking', 'venue booking', 'how to book', 'request a venue', 'reserve a venue'],
                'answer' => 'To book a venue, open Booking Management and start an event booking. Fill the venue, schedule, purpose, expected attendees, and resources. Your name, office, and email come from your account. A contact number is added when the account has one, and the booking can still be filed without it. A letter of request is optional. If you attach one, use a PDF, JPG, or PNG up to 5 MB. If a field is missing, the form names it and scrolls to it. Booking hours are 7:00 AM to 10:00 PM. The FCU Gym is exempt from those hours, and a gym booking asks you to accept the gym responsibilities. Ask at least 2 days ahead.',
            ],
            [
                'keys' => ['book a vehicle', 'vehicle booking', 'trip', 'book a trip', 'request a vehicle'],
                'answer' => 'To book a vehicle, open a vehicle booking and fill Trip Information first: destination, address, purpose, travel dates and times, and passengers. Then choose the vehicle and driver. The passenger count follows the seating of the vehicle you pick. Your name, office, and email come from your account. A contact number is added when the account has one, and the booking can still be filed without it. A letter of request is optional. The same missing-field guidance used on the event form applies as you complete the trip.',
            ],
            [
                'keys' => ['event approval', 'who approves an event', 'venue approval', 'event pipeline'],
                'answer' => 'An event booking is reviewed in this order: Unit Head, Event Admin, Admin Approvals, then Super Admin. You are notified when someone approves, rejects, or returns it. If it is returned, correct it and use Resend. Resend puts it back on the same step.',
            ],
            [
                'keys' => ['vehicle approval', 'who approves a vehicle', 'who approves a trip', 'vehicle pipeline'],
                'answer' => 'A vehicle booking is reviewed in this order: Unit Head, Vehicle Admin, Admin Approvals, OIC Accounting/Budgeting Office, then Super Admin. You are notified at each step. A return needs a reason. Resend puts the trip back on that same step.',
            ],
            [
                'keys' => ['cancel event', 'cancel a booking', 'cancel my event', 'cancel venue'],
                'answer' => 'You can cancel an event booking while it is still pending, at any step before the Super Admin approves or rejects it. You can also cancel it when it has been returned. After the Super Admin approves or rejects it, cancel is no longer available.',
            ],
            [
                'keys' => ['edit event', 'edit booking', 'change my event', 'edit venue'],
                'answer' => 'You can edit an event booking only while the Unit Head has not approved or rejected it. If the Unit Head returns it, you can still correct it and resend it. After the Unit Head approves or rejects it, the form stays locked.',
            ],
            [
                'keys' => ['edit vehicle', 'edit trip', 'change my trip'],
                'answer' => 'You can edit a vehicle booking before the Unit Head records a decision, and again if the booking is returned to you. After it moves past that first step, use Resend only when it has been returned.',
            ],
            [
                'keys' => ['fuel', 'wear', 'wear and tear', 'charge', 'fare', 'meal', 'driver meal', 'how much'],
                'answer' => 'The vehicle charge is the vehicle itself, plus ₱1,000 for each overnight. Within Roxas the vehicle is charged per person. Outside Roxas it is charged for every seat, whether or not they are all used, and that vehicle total is ₱7,000. A Hi-Ace has 14 seats and a Commuter has 12 seats. Only those two can be booked outside Roxas. Frontier and Canter stay within Roxas. Vehicle Admin and Admin Approvals can change the charge while the request is on their step. The booking slip and booking history record who changed a price and what it was before.',
            ],
            [
                'keys' => ['return', 'resend', 'returned'],
                'answer' => 'An approver can return a booking when it needs a correction. The return must include a reason. You receive a notification, fix the request, and press Resend. It goes back to the same approval step. The schedule stays held while it is returned.',
            ],
            [
                'keys' => ['group chat', 'group message', 'create a group', 'make a group'],
                'answer' => 'In Messenger, choose New group. Give the group a name and add at least two other active users. Everyone in the group can read and send messages. Archive hides the group from your active chats without deleting it for the other members.',
            ],
            [
                'keys' => ['archive', 'delete conversation', 'delete chat', 'remove chat'],
                'answer' => 'Archive hides a conversation from your active chats. The messages stay available under Archived, and you can restore them. Archiving is only for you. The other person, or the rest of a group, still has the conversation.',
            ],
            [
                'keys' => ['message', 'messenger', 'chat'],
                'answer' => 'Open Messenger from the sidebar, or use the message button at the lower right. Search a person to start a direct chat, or create a group. Active chats are listed together. Archive moves one out of that list until you restore it.',
            ],
            [
                'keys' => ['gym'],
                'answer' => 'The FCU Gym follows its own hours, not the usual 7:00 AM to 10:00 PM window. Monday, Tuesday, Thursday, and Friday are 6:00 AM to 8:00 AM and 4:00 PM to 6:00 PM. Wednesday and Saturday are 6:00 AM to 6:00 PM. Sunday is closed. The policy pops up when the Gym is selected, and a time outside those hours is blocked. The form asks you to accept the gym responsibilities. A university-wide gym designation is limited to the Super Admin and the Event Admin.',
            ],
            [
                'keys' => ['letter', 'attachment'],
                'answer' => 'A letter of request is optional on event and trip bookings. If you attach one, use a PDF, JPG, or PNG no larger than 5 MB. You can replace or remove that file before you submit.',
            ],
            [
                'keys' => ['notification', 'notified'],
                'answer' => 'The bell at the top lists unread notices. You are told when your booking is approved, rejected, or returned, including the person who acted. The office waiting on the next step is told too. Sending a corrected booking notifies the approver on that step. Click outside the open list to close it.',
            ],
            [
                'keys' => ['booking history', 'approval history'],
                'answer' => 'Booking History shows approved and rejected requests. Faculty and staff see their own event and vehicle bookings. The Student Republic sees their own event bookings. Approvers see the decisions they made. The Super Admin sees the overall history. Pending and cancelled requests stay out of that list. Open View to read the booking.',
            ],
        ];
    }
}
