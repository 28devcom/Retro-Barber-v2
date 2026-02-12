I have the following verification comments after thorough review and exploration of the codebase. Implement the comments by following the instructions in the comments verbatim.

---
## Comment 1: ClientSchedule lacks waitlist opt-in; AdminDashboard missing metrics and badge.

You are tasked with completing the waitlist system integration in the Retro Barber frontend. Focus on the remaining gaps identified in the review thread discussion:

**Original Concern (synthesized):** Implement waitlist opt-in during client booking when slots unavailable, plus dashboard visibility (metrics/badge).

**Current State:** AdminWaitlist.tsx has full UI (timer, prioritize, history, metrics). Backend APIs complete. Cancellation triggers notifications. But:
- ClientSchedule.tsx lacks waitlist fallback.
- AdminDashboard lacks waitlist metrics integration.

**Root Cause:** Incomplete end-to-end flow coverage; client-side booking doesn't surface waitlist as alternative.

**Complete Solution Steps:**

1. **`src/pages/client/ClientSchedule.tsx` (datetime step):**
   - When `availableSlots.length === 0`, replace static message with conditional UI:
     - Show prominent "Nenhum horário disponível" banner.
     - Add "Entrar na lista de espera" button → opens inline form/modal.
   - **Waitlist Form:** Prefill `selectedService`, `selectedBarber`, `selectedDate`, `selectedTime` (or range).
     - Fields: clientName (from authStore.user.name), phone (user.phone), notes.
     - Urgency: dropdown low/normal/high.
     - Submit → `aiStore.addWaitlistEntry({ clientPhone, clientName, preferredService: service.name, preferredBarberId, preferredDate, preferredTimeStart: selectedTime, urgency, notes })`.
     - Success: toast + navigate to appointments with success message.
   - Fallback: keep 'Next' disabled if no slots/waitlist submitted.

2. **`src/pages/admin/AdminDashboard.tsx`:**
   - Import `useAIAssistantStore`.
   - Add waitlist stat card to grid (5th card): "Na Lista de Espera" using `waitlistMetrics.waiting` or `waitlistEntries.filter(e => e.status === 'waiting').length`.
     - Fetch metrics on mount: `fetchWaitlistMetrics()` (add method if missing: GET `/waitlist/metrics`, store `waitlistMetrics`).
     - Badge style matching others, link to `/admin/waitlist`.
   - Position after occupancy card.

3. **Store Enhancement (`aiAssistantStore.ts` if needed):**
   - Add `fetchWaitlistMetrics`: GET `/api/v1/waitlist/metrics`, store `waitlistMetrics: {waiting, total, conversionRate, ...}`.
   - Expose `waitingCount: waitlistMetrics?.waiting ?? 0`.

4. **Broader Integration:**
   - Sidebar badge already uses `waitlist` key → ensure store provides count.
   - Test flow: unavailable slot → waitlist entry → admin notification → conversion.
   - Edge cases: no barber selected (any barber), time range, phone normalization.

**Validation:**
- ClientSchedule: unavailable → waitlist form → API call succeeds → entry appears in AdminWaitlist.
- Dashboard: shows real-time waiting count, updates on changes.
- Responsive: mobile-friendly form/modals.

Implement surgically without breaking existing booking flow. Preserve all current functionality.

### Referred Files
- e:\Retro_Baber_v2\app\src\pages\client\ClientSchedule.tsx
- e:\Retro_Baber_v2\app\src\pages\admin\AdminDashboard.tsx
- e:\Retro_Baber_v2\app\src\store\aiAssistantStore.ts
---