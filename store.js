/**
 * SkillSwap Core Store & Business Rules
 * Pure state-transition functions that always write to the ledger.
 * Wallet balances are strictly derived: startingCredits (10) + sum(ledger).
 */

(function (global) {
  'use strict';

  const STORAGE_KEY = 'skillswap_state_v1';
  const STARTING_CREDITS = 10;
  const MAX_ACTIVE_BOOKINGS = 3;
  const TWO_HOURS_MS = 2 * 60 * 60 * 1000;

  const CATEGORIES = [
    'Programming',
    'Languages',
    'Music',
    'Design',
    'Academics',
    'Fitness',
    'Cooking'
  ];

  const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];

  const DEMO_MEMBERS = [
    { id: 'aarav', name: 'Aarav Sharma', startingCredits: STARTING_CREDITS },
    { id: 'meera', name: 'Meera Nair', startingCredits: STARTING_CREDITS },
    { id: 'kabir', name: 'Kabir Verma', startingCredits: STARTING_CREDITS },
    { id: 'sana', name: 'Sana Khan', startingCredits: STARTING_CREDITS },
    { id: 'dev', name: 'Dev Patel', startingCredits: STARTING_CREDITS },
    { id: 'isha', name: 'Isha Gupta', startingCredits: STARTING_CREDITS }
  ];

  function cloneState(state) {
    return JSON.parse(JSON.stringify(state));
  }

  function formatDateTimeShort(isoString) {
    const d = new Date(isoString);
    return d.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function getMember(state, memberId) {
    return state.members.find((m) => m.id === memberId) || null;
  }

  function getMemberLedger(state, memberId) {
    return state.ledger
      .filter((entry) => entry.memberId === memberId)
      .slice()
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }

  function getMemberLedgerSum(state, memberId) {
    return state.ledger
      .filter((entry) => entry.memberId === memberId)
      .reduce((sum, entry) => sum + entry.amount, 0);
  }

  function getMemberBalance(state, memberId) {
    const member = getMember(state, memberId);
    if (!member) return 0;
    return member.startingCredits + getMemberLedgerSum(state, memberId);
  }

  function getOfferAverageRating(offer) {
    if (!offer.ratings || offer.ratings.length === 0) {
      return { average: 0, count: 0 };
    }
    const sum = offer.ratings.reduce((acc, r) => acc + r.value, 0);
    return {
      average: Number((sum / offer.ratings.length).toFixed(1)),
      count: offer.ratings.length
    };
  }

  function getOpenSlots(offer, nowMs) {
    const current = typeof nowMs === 'number' ? nowMs : Date.now();
    return offer.slots.filter(
      (slot) => slot.bookedBy === null && new Date(slot.startTime).getTime() > current
    );
  }

  function intervalsOverlap(startA, durAMin, startB, durBMin) {
    const a0 = new Date(startA).getTime();
    const a1 = a0 + durAMin * 60 * 1000;
    const b0 = new Date(startB).getTime();
    const b1 = b0 + durBMin * 60 * 1000;
    return a0 < b1 && b0 < a1;
  }

  function createSeedState(nowMs) {
    const now = typeof nowMs === 'number' ? nowMs : Date.now();
    const min = 60 * 1000;
    const hour = 60 * min;
    const day = 24 * hour;

    const iso = (offsetMs) => new Date(now + offsetMs).toISOString();

    const offerTemplates = [
      {
        id: 'off-1',
        title: 'JavaScript Async & Promises Deep Dive',
        mentorId: 'meera',
        category: 'Programming',
        level: 'Intermediate',
        duration: 60,
        cost: 3,
        offsets: [75 * min, 1 * day + 2 * hour, 3 * day + 4 * hour, 5 * day]
      },
      {
        id: 'off-2',
        title: 'Python Data Structures for Interviews',
        mentorId: 'aarav',
        category: 'Programming',
        level: 'Intermediate',
        duration: 60,
        cost: 4,
        offsets: [3 * hour, 2 * day + 1 * hour, 4 * day + 3 * hour]
      },
      {
        id: 'off-3',
        title: 'Conversational Spanish Basics',
        mentorId: 'sana',
        category: 'Languages',
        level: 'Beginner',
        duration: 30,
        cost: 2,
        offsets: [50 * min, 1 * day + 5 * hour, 2 * day + 6 * hour, 6 * day]
      },
      {
        id: 'off-4',
        title: 'Acoustic Guitar Fingerpicking',
        mentorId: 'kabir',
        category: 'Music',
        level: 'Beginner',
        duration: 30,
        cost: 2,
        offsets: [4 * hour, 2 * day + 2 * hour, 4 * day + 1 * hour]
      },
      {
        id: 'off-5',
        title: 'Figma Auto-Layout & Design Systems',
        mentorId: 'isha',
        category: 'Design',
        level: 'Intermediate',
        duration: 60,
        cost: 5,
        offsets: [6 * hour, 1 * day + 3 * hour, 3 * day + 2 * hour, 5 * day + 4 * hour]
      },
      {
        id: 'off-6',
        title: 'Linear Algebra Intuition & Proofs',
        mentorId: 'dev',
        category: 'Academics',
        level: 'Advanced',
        duration: 60,
        cost: 4,
        offsets: [5 * hour, 2 * day + 4 * hour, 5 * day + 1 * hour]
      },
      {
        id: 'off-7',
        title: 'Mobility & Core Strength Flow',
        mentorId: 'kabir',
        category: 'Fitness',
        level: 'Beginner',
        duration: 30,
        cost: 1,
        offsets: [90 * min, 1 * day + 1 * hour, 3 * day + 5 * hour, 6 * day + 2 * hour]
      },
      {
        id: 'off-8',
        title: 'Authentic Sourdough & Artisan Bread',
        mentorId: 'sana',
        category: 'Cooking',
        level: 'Intermediate',
        duration: 60,
        cost: 3,
        offsets: [7 * hour, 2 * day + 5 * hour, 4 * day + 6 * hour]
      },
      {
        id: 'off-9',
        title: 'React State & Performance Patterns',
        mentorId: 'meera',
        category: 'Programming',
        level: 'Advanced',
        duration: 60,
        cost: 5,
        offsets: [8 * hour, 3 * day + 1 * hour, 6 * day + 3 * hour]
      },
      {
        id: 'off-10',
        title: 'Japanese Hiragana & Travel Phrases',
        mentorId: 'isha',
        category: 'Languages',
        level: 'Beginner',
        duration: 30,
        cost: 2,
        offsets: [10 * hour, 1 * day + 7 * hour, 4 * day + 2 * hour]
      },
      {
        id: 'off-11',
        title: 'Music Theory & Chord Progressions',
        mentorId: 'dev',
        category: 'Music',
        level: 'Intermediate',
        duration: 30,
        cost: 3,
        offsets: [12 * hour, 2 * day + 8 * hour, 5 * day + 2 * hour]
      },
      {
        id: 'off-12',
        title: 'UI Typography & Color Contrast',
        mentorId: 'isha',
        category: 'Design',
        level: 'Beginner',
        duration: 30,
        cost: 2,
        offsets: [14 * hour, 3 * day + 3 * hour, 6 * day + 1 * hour]
      },
      {
        id: 'off-13',
        title: 'Calculus III Vector Fields Review',
        mentorId: 'aarav',
        category: 'Academics',
        level: 'Advanced',
        duration: 60,
        cost: 3,
        offsets: [16 * hour, 2 * day + 3 * hour, 5 * day + 5 * hour]
      },
      {
        id: 'off-14',
        title: '20-Minute Weekday Indian Curries',
        mentorId: 'meera',
        category: 'Cooking',
        level: 'Beginner',
        duration: 30,
        cost: 1,
        offsets: [18 * hour, 1 * day + 4 * hour, 4 * day + 4 * hour]
      },
      {
        id: 'off-15',
        title: 'System Design Mock Interview (Sold Out)',
        mentorId: 'dev',
        category: 'Programming',
        level: 'Advanced',
        duration: 60,
        cost: 5,
        offsets: [1 * day + 6 * hour, 2 * day + 7 * hour, 3 * day + 7 * hour]
      }
    ];

    const offers = offerTemplates.map((tpl) => ({
      id: tpl.id,
      title: tpl.title,
      mentorId: tpl.mentorId,
      category: tpl.category,
      level: tpl.level,
      duration: tpl.duration,
      cost: tpl.cost,
      ratings: [],
      slots: tpl.offsets.map((offset, idx) => ({
        id: `${tpl.id}-slot-${idx + 1}`,
        startTime: iso(offset),
        durationMinutes: tpl.duration,
        bookedBy: null,
        bookingId: null
      }))
    }));

    const bookings = [];
    const ledger = [];
    let seq = 1001;
    let ledgerSeq = 1;

    function addSeededBooking({
      offerId,
      slotIndex,
      learnerId,
      customStartOffsetMs,
      status,
      rating
    }) {
      const offer = offers.find((o) => o.id === offerId);
      const slot = offer.slots[slotIndex];
      if (typeof customStartOffsetMs === 'number') {
        slot.startTime = iso(customStartOffsetMs);
      }
      const bookingId = `BK-${seq++}`;
      slot.bookedBy = learnerId;
      slot.bookingId = bookingId;

      bookings.push({
        bookingId,
        offerId: offer.id,
        slotId: slot.id,
        learnerId,
        mentorId: offer.mentorId,
        startTime: slot.startTime,
        durationMinutes: offer.duration,
        cost: offer.cost,
        status,
        rating: rating || null,
        createdAt: iso(-2 * day)
      });

      ledger.push({
        id: `LD-${ledgerSeq++}`,
        memberId: learnerId,
        type: 'booking',
        amount: -offer.cost,
        bookingId,
        description: offer.title,
        date: iso(-2 * day)
      });

      if (status === 'Completed') {
        ledger.push({
          id: `LD-${ledgerSeq++}`,
          memberId: offer.mentorId,
          type: 'earning',
          amount: offer.cost,
          bookingId,
          description: `Earned: ${offer.title}`,
          date: slot.startTime
        });
        if (rating) {
          offer.ratings.push({ bookingId, learnerId, value: rating });
        }
      }
    }

    // 1. Fully book off-15 (all 3 slots taken)
    addSeededBooking({ offerId: 'off-15', slotIndex: 0, learnerId: 'meera', status: 'Booked' });
    addSeededBooking({ offerId: 'off-15', slotIndex: 1, learnerId: 'kabir', status: 'Booked' });
    addSeededBooking({ offerId: 'off-15', slotIndex: 2, learnerId: 'sana', status: 'Booked' });

    // 2. Pre-existing completed sessions with ratings so average ratings are non-zero
    // Note: keep Aarav at exactly 10 credits initially so Test 1 (10 -> 7) is clean.
    // Give Meera, Kabir, Sana, Dev, Isha realistic histories.
    // Let's add a past slot to off-1, off-4, off-5 for completed sessions
    offers[0].slots.unshift({
      id: 'off-1-slot-0',
      startTime: iso(-1 * day),
      durationMinutes: 60,
      bookedBy: null,
      bookingId: null
    });
    addSeededBooking({ offerId: 'off-1', slotIndex: 0, learnerId: 'kabir', status: 'Completed', rating: 5 });

    offers[3].slots.unshift({
      id: 'off-4-slot-0',
      startTime: iso(-2 * day),
      durationMinutes: 30,
      bookedBy: null,
      bookingId: null
    });
    addSeededBooking({ offerId: 'off-4', slotIndex: 0, learnerId: 'sana', status: 'Completed', rating: 4 });

    offers[4].slots.unshift({
      id: 'off-5-slot-0',
      startTime: iso(-1 * day - 4 * hour),
      durationMinutes: 60,
      bookedBy: null,
      bookingId: null
    });
    addSeededBooking({ offerId: 'off-5', slotIndex: 0, learnerId: 'meera', status: 'Completed', rating: 5 });

    // 3. Seed an already-started Booked session on Aarav's offer (off-2) so Mentor Desk completion can be tested immediately
    offers[1].slots.unshift({
      id: 'off-2-slot-0',
      startTime: iso(-10 * min),
      durationMinutes: 60,
      bookedBy: null,
      bookingId: null
    });
    addSeededBooking({ offerId: 'off-2', slotIndex: 0, learnerId: 'isha', status: 'Booked' });

    // 4. Seed an extra booking for Dev so Dev has 4 credits (for testing insufficient credits on a 5-credit session)
    // Dev currently has 10 credits. Booking off-4 (cost 2) and off-6? No, Dev owns off-6.
    // Let's have Dev book off-13 (cost 3, Aarav's offer) and off-8 (cost 3, Sana's offer) -> 10 - 3 - 3 = 4 credits!
    addSeededBooking({ offerId: 'off-13', slotIndex: 1, learnerId: 'dev', status: 'Booked' });
    addSeededBooking({ offerId: 'off-8', slotIndex: 1, learnerId: 'dev', status: 'Booked' });

    return {
      members: cloneState(DEMO_MEMBERS),
      offers,
      bookings,
      ledger,
      selectedMemberId: 'aarav',
      nextBookingSeq: seq,
      nextLedgerSeq: ledgerSeq
    };
  }

  function loadState() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.members) && Array.isArray(parsed.offers)) {
          return parsed;
        }
      }
    } catch (e) {
      // Fall back to seed state if storage is unavailable or corrupted
    }
    const seed = createSeedState();
    saveState(seed);
    return seed;
  }

  function saveState(state) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      // Ignore storage quota errors in restricted contexts
    }
  }

  function resetState(nowMs) {
    const seed = createSeedState(nowMs);
    saveState(seed);
    return seed;
  }

  function selectMember(state, memberId) {
    if (!getMember(state, memberId)) {
      return { ok: false, error: 'Selected member does not exist.' };
    }
    const next = cloneState(state);
    next.selectedMemberId = memberId;
    saveState(next);
    return { ok: true, state: next };
  }

  function bookSlot(state, { offerId, slotId, learnerId, nowMs }) {
    const now = typeof nowMs === 'number' ? nowMs : Date.now();
    const offer = state.offers.find((o) => o.id === offerId);
    if (!offer) {
      return { ok: false, error: 'Offer not found.' };
    }
    const slot = offer.slots.find((s) => s.id === slotId);
    if (!slot) {
      return { ok: false, error: 'Time slot not found.' };
    }

    // Rule 5: Own offer check
    if (offer.mentorId === learnerId) {
      return { ok: false, error: 'You cannot book your own offer.' };
    }

    // Rule 2: Slot already taken or in the past
    if (slot.bookedBy !== null || new Date(slot.startTime).getTime() <= now) {
      return { ok: false, error: 'This slot is unavailable (already booked or in the past).' };
    }

    // Rule 1: Sufficient credits
    const balance = getMemberBalance(state, learnerId);
    if (balance < offer.cost) {
      return {
        ok: false,
        error: `Not enough credits. You need ${offer.cost} but have ${balance}.`
      };
    }

    // Rule 3: Max 3 active bookings
    const activeBookings = state.bookings.filter(
      (b) => b.learnerId === learnerId && b.status === 'Booked'
    );
    if (activeBookings.length >= MAX_ACTIVE_BOOKINGS) {
      return {
        ok: false,
        error: 'Booking limit reached: you can have at most 3 active bookings.'
      };
    }

    // Rule 4: Time clash with existing active booking
    const clash = activeBookings.find((b) =>
      intervalsOverlap(slot.startTime, slot.durationMinutes, b.startTime, b.durationMinutes)
    );
    if (clash) {
      const clashOffer = state.offers.find((o) => o.id === clash.offerId);
      const clashTitle = clashOffer ? clashOffer.title : 'another session';
      return {
        ok: false,
        error: `Time clash with your session '${clashTitle}' at ${formatDateTimeShort(clash.startTime)}.`
      };
    }

    const next = cloneState(state);
    const nextOffer = next.offers.find((o) => o.id === offerId);
    const nextSlot = nextOffer.slots.find((s) => s.id === slotId);

    const bookingId = `BK-${next.nextBookingSeq++}`;
    nextSlot.bookedBy = learnerId;
    nextSlot.bookingId = bookingId;

    const booking = {
      bookingId,
      offerId: nextOffer.id,
      slotId: nextSlot.id,
      learnerId,
      mentorId: nextOffer.mentorId,
      startTime: nextSlot.startTime,
      durationMinutes: nextSlot.durationMinutes,
      cost: nextOffer.cost,
      status: 'Booked',
      rating: null,
      createdAt: new Date(now).toISOString()
    };

    next.bookings.push(booking);
    next.ledger.push({
      id: `LD-${next.nextLedgerSeq++}`,
      memberId: learnerId,
      type: 'booking',
      amount: -nextOffer.cost,
      bookingId,
      description: nextOffer.title,
      date: new Date(now).toISOString()
    });

    saveState(next);
    return { ok: true, state: next, booking };
  }

  function calculateRefundAmount(booking, nowMs) {
    const now = typeof nowMs === 'number' ? nowMs : Date.now();
    const diffMs = new Date(booking.startTime).getTime() - now;
    if (diffMs >= TWO_HOURS_MS) {
      return booking.cost;
    }
    return Math.floor(booking.cost * 0.5);
  }

  function cancelBooking(state, { bookingId, learnerId, nowMs }) {
    const now = typeof nowMs === 'number' ? nowMs : Date.now();
    const booking = state.bookings.find((b) => b.bookingId === bookingId);
    if (!booking) {
      return { ok: false, error: 'Booking not found.' };
    }
    if (booking.learnerId !== learnerId) {
      return { ok: false, error: 'You can only cancel your own bookings.' };
    }
    if (booking.status === 'Completed') {
      return { ok: false, error: 'Completed sessions cannot be cancelled.' };
    }
    if (booking.status === 'Cancelled') {
      return { ok: false, error: 'This session is already cancelled.' };
    }

    const refundAmount = calculateRefundAmount(booking, now);
    const next = cloneState(state);
    const nextBooking = next.bookings.find((b) => b.bookingId === bookingId);
    nextBooking.status = 'Cancelled';

    const offer = next.offers.find((o) => o.id === nextBooking.offerId);
    if (offer) {
      const slot = offer.slots.find((s) => s.id === nextBooking.slotId);
      if (slot) {
        slot.bookedBy = null;
        slot.bookingId = null;
      }
    }

    next.ledger.push({
      id: `LD-${next.nextLedgerSeq++}`,
      memberId: learnerId,
      type: 'refund',
      amount: refundAmount,
      bookingId,
      description: `Refund: ${offer ? offer.title : bookingId}`,
      date: new Date(now).toISOString()
    });

    saveState(next);
    return { ok: true, state: next, refundAmount };
  }

  function rateBooking(state, { bookingId, learnerId, rating }) {
    const numericRating = Number(rating);
    if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      return { ok: false, error: 'Rating must be a whole number between 1 and 5.' };
    }
    const booking = state.bookings.find((b) => b.bookingId === bookingId);
    if (!booking) {
      return { ok: false, error: 'Booking not found.' };
    }
    if (booking.learnerId !== learnerId) {
      return { ok: false, error: 'You can only rate your own sessions.' };
    }
    if (booking.status !== 'Completed') {
      return { ok: false, error: 'You can only rate completed sessions.' };
    }
    if (booking.rating !== null) {
      return { ok: false, error: 'You have already rated this session.' };
    }

    const next = cloneState(state);
    const nextBooking = next.bookings.find((b) => b.bookingId === bookingId);
    nextBooking.rating = numericRating;

    const offer = next.offers.find((o) => o.id === nextBooking.offerId);
    if (offer) {
      offer.ratings.push({
        bookingId,
        learnerId,
        value: numericRating
      });
    }

    saveState(next);
    return { ok: true, state: next };
  }

  function completeBooking(state, { bookingId, mentorId, nowMs }) {
    const now = typeof nowMs === 'number' ? nowMs : Date.now();
    const booking = state.bookings.find((b) => b.bookingId === bookingId);
    if (!booking) {
      return { ok: false, error: 'Booking not found.' };
    }
    if (booking.mentorId !== mentorId) {
      return { ok: false, error: 'Only the mentor of this offer can complete it.' };
    }
    if (booking.status === 'Cancelled') {
      return { ok: false, error: 'A cancelled session cannot be completed.' };
    }
    if (booking.status === 'Completed') {
      return { ok: false, error: 'This session is already completed.' };
    }
    if (now < new Date(booking.startTime).getTime()) {
      return { ok: false, error: 'Session has not started yet.' };
    }

    const next = cloneState(state);
    const nextBooking = next.bookings.find((b) => b.bookingId === bookingId);
    nextBooking.status = 'Completed';

    const offer = next.offers.find((o) => o.id === nextBooking.offerId);
    next.ledger.push({
      id: `LD-${next.nextLedgerSeq++}`,
      memberId: mentorId,
      type: 'earning',
      amount: nextBooking.cost,
      bookingId,
      description: `Earned: ${offer ? offer.title : bookingId}`,
      date: new Date(now).toISOString()
    });

    saveState(next);
    return { ok: true, state: next };
  }

  function createOffer(state, { mentorId, title, category, level, duration, cost, slotTimes, nowMs }) {
    const now = typeof nowMs === 'number' ? nowMs : Date.now();
    const cleanTitle = (title || '').trim();
    if (!cleanTitle) {
      return { ok: false, error: 'Offer title cannot be empty.' };
    }
    if (!category || !CATEGORIES.includes(category)) {
      return { ok: false, error: 'Please select a valid category.' };
    }
    if (!level || !LEVELS.includes(level)) {
      return { ok: false, error: 'Please select a valid skill level.' };
    }
    const dur = Number(duration);
    if (dur !== 30 && dur !== 60) {
      return { ok: false, error: 'Duration must be 30 or 60 minutes.' };
    }
    const numCost = Number(cost);
    if (!Number.isInteger(numCost) || numCost < 1 || numCost > 5) {
      return { ok: false, error: 'Credit cost must be an integer between 1 and 5.' };
    }
    if (!Array.isArray(slotTimes) || slotTimes.length === 0) {
      return { ok: false, error: 'Please add at least one time slot.' };
    }

    const parsedTimestamps = [];
    for (let i = 0; i < slotTimes.length; i++) {
      const ts = new Date(slotTimes[i]).getTime();
      if (Number.isNaN(ts)) {
        return { ok: false, error: 'One or more time slots have an invalid date/time.' };
      }
      if (ts <= now) {
        return { ok: false, error: 'Time slots cannot be in the past.' };
      }
      parsedTimestamps.push(ts);
    }

    // Check duplicates and overlaps within the same offer
    const sorted = parsedTimestamps.slice().sort((a, b) => a - b);
    for (let i = 0; i < sorted.length - 1; i++) {
      if (sorted[i] === sorted[i + 1]) {
        return { ok: false, error: 'Duplicate time slots are not allowed.' };
      }
      if (sorted[i] + dur * 60 * 1000 > sorted[i + 1]) {
        return { ok: false, error: 'Time slots within the same offer cannot overlap.' };
      }
    }

    const next = cloneState(state);
    const offerId = `off-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const newOffer = {
      id: offerId,
      title: cleanTitle,
      mentorId,
      category,
      level,
      duration: dur,
      cost: numCost,
      ratings: [],
      slots: sorted.map((ts, idx) => ({
        id: `${offerId}-slot-${idx + 1}`,
        startTime: new Date(ts).toISOString(),
        durationMinutes: dur,
        bookedBy: null,
        bookingId: null
      }))
    };

    next.offers.unshift(newOffer);
    saveState(next);
    return { ok: true, state: next, offer: newOffer };
  }

  global.SkillSwapStore = {
    CATEGORIES,
    LEVELS,
    STARTING_CREDITS,
    MAX_ACTIVE_BOOKINGS,
    loadState,
    saveState,
    resetState,
    selectMember,
    getMember,
    getMemberLedger,
    getMemberLedgerSum,
    getMemberBalance,
    getOfferAverageRating,
    getOpenSlots,
    bookSlot,
    calculateRefundAmount,
    cancelBooking,
    rateBooking,
    completeBooking,
    createOffer
  };
})(window);
