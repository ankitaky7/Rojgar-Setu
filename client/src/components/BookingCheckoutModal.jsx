import { useState } from 'react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { getInitials } from '../utils/geo';
import loadRazorpay from '../utils/loadRazorpay';

const PLACEHOLDER_KEYS = new Set(['', 'rzp_test_placeholder', 'rzp_test_replace_me']);

export default function BookingCheckoutModal({
  worker,
  defaultAddress = '',
  onClose,
  onBookingConfirmed,
}) {
  const { user } = useAuth();
  const workerSkills =
    Array.isArray(worker.skills) && worker.skills.length > 0 ? worker.skills : ['Helper'];

  const [durationDays, setDurationDays] = useState(2);
  const [selectedSkill, setSelectedSkill] = useState(workerSkills[0]);
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [arrivalTime, setArrivalTime] = useState('09:00');
  const [workAddress, setWorkAddress] = useState(defaultAddress);
  const [taskDescription, setTaskDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  const dailyRate = Number(worker.dailyRate || 500);
  const totalPayable = dailyRate * durationDays;
  const distanceLabel =
    typeof worker.distanceKm === 'number' ? `${worker.distanceKm.toFixed(1)} km away` : 'Nearby';

  async function handleCheckout(event) {
    event.preventDefault();
    setError('');

    if (!workAddress.trim()) {
      setError('Please enter your job site address and landmark.');
      return;
    }

    setSubmitting(true);
    try {
      const { data: orderData } = await api.post('/payments/create-order', {
        workerId: worker._id,
        skill: selectedSkill,
        durationDays,
        startDate,
        arrivalTime,
        workAddress: workAddress.trim(),
        taskDescription: taskDescription.trim(),
      });

      const resolvedKeyId = (
        orderData.keyId ||
        import.meta.env.VITE_RAZORPAY_KEY_ID ||
        ''
      ).trim();

      if (PLACEHOLDER_KEYS.has(resolvedKeyId)) {
        setError(
          'Razorpay Test Key ID is still a placeholder. Configure valid rzp_test_ keys in server/.env and client/.env to launch Checkout.'
        );
        setSubmitting(false);
        return;
      }

      await loadRazorpay();

      const options = {
        key: resolvedKeyId,
        amount: orderData.amount,
        currency: orderData.currency || 'INR',
        name: 'Rojgar Setu',
        description: `${durationDays}-Day ${selectedSkill} · ${worker.name}`,
        order_id: orderData.orderId,
        prefill: {
          name: user?.name || '',
          email: user?.email || '',
          contact: user?.phone || '',
        },
        theme: {
          color: '#2563EB',
        },
        handler: async (paymentResponse) => {
          try {
            const { data: verifyData } = await api.post('/payments/verify', {
              razorpay_order_id: paymentResponse.razorpay_order_id,
              razorpay_payment_id: paymentResponse.razorpay_payment_id,
              razorpay_signature: paymentResponse.razorpay_signature,
            });
            setConfirmedBooking(verifyData.booking);
            onBookingConfirmed?.(verifyData.booking);
          } catch (verifyErr) {
            setError(
              verifyErr.response?.data?.message ||
                'Payment verification failed. Contact support if amount was debited.'
            );
          } finally {
            setSubmitting(false);
          }
        },
        modal: {
          ondismiss: () => {
            setSubmitting(false);
            setError('Payment cancelled. Booking was not confirmed.');
          },
        },
      };

      const razorpayInstance = new window.Razorpay(options);
      razorpayInstance.on('payment.failed', (failureResp) => {
        setSubmitting(false);
        setError(
          failureResp?.error?.description || 'Payment failed in Razorpay. Please try again.'
        );
      });
      razorpayInstance.open();
    } catch (err) {
      setError(
        err.response?.data?.message || err.message || 'Unable to start Razorpay checkout.'
      );
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-deep-slate/50 flex items-center justify-center p-gutter-md overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="checkout-modal-title"
    >
      <div className="w-full max-w-[480px] bg-card-bg border border-card-border rounded-lg shadow-2xl overflow-hidden flex flex-col my-auto">
        {/* Modal Top Bar */}
        <div className="px-gutter-lg py-4 border-b border-card-border flex items-center justify-between">
          <h2 id="checkout-modal-title" className="font-headline text-title-lg text-deep-slate">
            {confirmedBooking ? 'Booking Confirmed' : 'Confirm Direct Booking'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close booking modal"
            className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-canvas-bg border border-card-border text-neutral-text hover:text-deep-slate disabled:opacity-50 transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        {confirmedBooking ? (
          <div className="p-gutter-lg flex flex-col items-center text-center gap-gutter-md">
            <div className="w-14 h-14 rounded-full bg-emerald-green-tint border border-emerald-green-border text-light-tertiary flex items-center justify-center">
              <span
                className="material-symbols-outlined text-headline-md"
                style={{ fontVariationSettings: "'FILL' 1" }}
                aria-hidden="true"
              >
                check_circle
              </span>
            </div>

            <div className="flex flex-col gap-1">
              <h3 className="font-headline text-headline-sm text-deep-slate">
                Payment Verified &amp; Request Sent
              </h3>
              <p className="font-body text-body-md text-neutral-text">
                {worker.name} has received your {confirmedBooking.durationDays}-day booking request.
                You will be notified live as soon as they accept.
              </p>
            </div>

            <div className="w-full rounded-md bg-canvas-bg border border-card-border p-gutter-md text-left flex flex-col gap-gutter-xs">
              <div className="flex justify-between text-body-sm">
                <span className="text-neutral-text">Booking ID</span>
                <span className="font-mono text-mono-md text-deep-slate">
                  {confirmedBooking._id.slice(-8).toUpperCase()}
                </span>
              </div>
              <div className="flex justify-between text-body-sm">
                <span className="text-neutral-text">Total Paid (₹0 Fee)</span>
                <span className="font-label text-label-lg text-light-tertiary tabular-nums">
                  ₹{Number(confirmedBooking.totalAmount).toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex justify-between text-body-sm">
                <span className="text-neutral-text">Status</span>
                <span className="px-2 py-0.5 rounded-full bg-cobalt-blue-tint text-light-primary font-label text-label-sm">
                  Requested
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full py-3 rounded bg-light-primary text-light-on-primary hover:bg-cobalt-blue-hover font-label text-label-lg transition-colors duration-state-change"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleCheckout} className="p-gutter-lg flex flex-col gap-gutter-md">
            {/* Worker Header */}
            <div className="flex items-center justify-between gap-gutter-md pb-gutter-md border-b border-card-border">
              <div className="flex items-center gap-gutter-sm min-w-0">
                <div
                  className="w-12 h-12 rounded-full bg-cobalt-blue-tint border border-cobalt-blue-border flex items-center justify-center font-headline text-title-md text-light-primary shrink-0"
                  aria-hidden="true"
                >
                  {getInitials(worker.name)}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-gutter-xs flex-wrap">
                    <h3 className="font-title text-title-md text-deep-slate truncate">
                      {worker.name}
                    </h3>
                    <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-emerald-green-tint border border-emerald-green-border text-light-tertiary">
                      <span
                        className="material-symbols-outlined text-body-sm"
                        style={{ fontVariationSettings: "'FILL' 1" }}
                        aria-hidden="true"
                      >
                        verified
                      </span>
                      <span className="font-label text-label-sm">Verified</span>
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-neutral-text tabular-nums">
                    {selectedSkill} · {distanceLabel}
                  </p>
                </div>
              </div>

              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-green-tint text-light-tertiary font-label text-label-sm shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-green" aria-hidden="true" />
                Available Now
              </span>
            </div>

            {workerSkills.length > 1 && (
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-deep-slate">Select Trade</span>
                <div className="flex flex-wrap gap-gutter-xs">
                  {workerSkills.map((skill) => (
                    <button
                      key={skill}
                      type="button"
                      onClick={() => setSelectedSkill(skill)}
                      className={`px-3 py-1 rounded-full border font-label text-label-md transition-colors duration-state-change ${
                        selectedSkill === skill
                          ? 'bg-light-primary text-light-on-primary border-light-primary'
                          : 'bg-card-bg border-card-border text-neutral-text hover:border-deep-slate'
                      }`}
                    >
                      {skill}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 1-3 Day Selectable Duration Cards */}
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-deep-slate">
                Select Job Duration (1–3 Days)
              </span>
              <div className="grid grid-cols-3 gap-gutter-sm">
                {[1, 2, 3].map((days) => {
                  const selected = durationDays === days;
                  const amount = dailyRate * days;
                  return (
                    <button
                      key={days}
                      type="button"
                      onClick={() => setDurationDays(days)}
                      className={`rounded p-3 text-left transition-colors duration-state-change ${
                        selected
                          ? 'border-2 border-cobalt-blue bg-cobalt-blue-tint'
                          : 'border border-card-border bg-card-bg hover:border-cobalt-blue'
                      }`}
                    >
                      <p className="font-title text-title-md text-deep-slate">
                        {days} {days === 1 ? 'Day' : 'Days'}
                      </p>
                      <p
                        className={`tabular-nums ${
                          selected
                            ? 'font-label text-label-md text-light-primary'
                            : 'font-body text-body-sm text-neutral-text'
                        }`}
                      >
                        ₹{amount.toLocaleString('en-IN')}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Start Date & Arrival Time */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-deep-slate">Start Date</span>
                <input
                  type="date"
                  value={startDate}
                  min={new Date().toISOString().slice(0, 10)}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full rounded border border-card-border bg-card-bg px-3 py-2 text-body-md text-deep-slate focus:border-cobalt-blue focus:outline-none focus:ring-1 focus:ring-cobalt-blue"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-deep-slate">Arrival Time</span>
                <input
                  type="time"
                  value={arrivalTime}
                  onChange={(e) => setArrivalTime(e.target.value)}
                  className="w-full rounded border border-card-border bg-card-bg px-3 py-2 text-body-md text-deep-slate focus:border-cobalt-blue focus:outline-none focus:ring-1 focus:ring-cobalt-blue"
                />
              </label>
            </div>

            {/* GPS Work Address & Landmark */}
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-deep-slate">
                GPS Work Address &amp; Landmark
              </span>
              <div className="relative flex items-center">
                <span
                  className="material-symbols-outlined absolute left-3 text-cobalt-blue text-title-md pointer-events-none"
                  aria-hidden="true"
                >
                  location_on
                </span>
                <input
                  type="text"
                  value={workAddress}
                  onChange={(e) => setWorkAddress(e.target.value)}
                  placeholder="House/Plot No., Street, Landmark"
                  className="w-full rounded border border-card-border bg-card-bg pl-9 pr-3 py-2 text-body-md text-deep-slate placeholder:text-neutral-subtle focus:border-cobalt-blue focus:outline-none focus:ring-1 focus:ring-cobalt-blue"
                />
              </div>
            </label>

            {/* Task Description */}
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-deep-slate">
                Short Task Description
              </span>
              <textarea
                rows={2}
                value={taskDescription}
                onChange={(e) => setTaskDescription(e.target.value)}
                placeholder="Describe the repair or job requirements..."
                className="w-full rounded border border-card-border bg-card-bg px-3 py-2 text-body-md text-deep-slate placeholder:text-neutral-subtle focus:border-cobalt-blue focus:outline-none focus:ring-1 focus:ring-cobalt-blue"
              />
            </label>

            {/* Inset Wage Breakdown Box */}
            <div className="rounded-md bg-canvas-bg border border-card-border p-gutter-md flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between text-body-md text-neutral-text">
                <span>
                  Daily Wage (₹{dailyRate.toLocaleString('en-IN')} × {durationDays}{' '}
                  {durationDays === 1 ? 'Day' : 'Days'})
                </span>
                <span className="font-label text-label-lg text-deep-slate tabular-nums">
                  ₹{totalPayable.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex items-center justify-between text-body-md">
                <span className="text-neutral-text">Middleman Commission</span>
                <span className="font-label text-label-lg text-light-tertiary tabular-nums">
                  ₹0
                </span>
              </div>
              <div className="pt-gutter-xs mt-gutter-xs border-t border-card-border flex items-center justify-between">
                <span className="font-title text-title-md text-deep-slate">Total Payable</span>
                <span className="font-headline text-headline-sm text-deep-slate tabular-nums">
                  ₹{totalPayable.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded bg-light-error-container border border-light-error/30 px-3 py-2 text-body-sm text-light-on-error-container"
              >
                {error}
              </div>
            )}

            <div className="flex flex-col gap-gutter-xs">
              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3.5 rounded bg-light-primary text-light-on-primary hover:bg-cobalt-blue-hover disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt-blue transition-colors duration-state-change font-label text-label-lg tabular-nums"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  lock
                </span>
                <span>
                  {submitting
                    ? 'Processing Payment...'
                    : `Pay ₹${totalPayable.toLocaleString('en-IN')} & Confirm Booking`}
                </span>
              </button>
              <p className="font-body text-body-sm text-neutral-subtle text-center">
                Secured by Razorpay · UPI, Cards &amp; NetBanking
              </p>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
