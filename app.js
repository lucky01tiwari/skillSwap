/**
 * SkillSwap UI Controller
 * Calls pure functions in SkillSwapStore and renders the resulting state.
 */

(function () {
  'use strict';

  const Store = window.SkillSwapStore;
  let state = Store.loadState();
  let activeTab = 'marketplace';
  let activeOfferIdInModal = null;
  let pendingSlots = [];
  let confirmCallback = null;
  let isBookingInFlight = false;

  const els = {
    navButtons: document.querySelectorAll('.nav-btn'),
    views: {
      marketplace: document.getElementById('view-marketplace'),
      wallet: document.getElementById('view-wallet'),
      sessions: document.getElementById('view-sessions'),
      mentor: document.getElementById('view-mentor')
    },
    memberSelect: document.getElementById('memberSelect'),
    headerBalance: document.getElementById('headerBalance'),
    resetDemoBtn: document.getElementById('resetDemoBtn'),
    themeToggleBtn: document.getElementById('themeToggleBtn'),

    // Marketplace
    searchInput: document.getElementById('searchInput'),
    categoryFilter: document.getElementById('categoryFilter'),
    levelFilter: document.getElementById('levelFilter'),
    sortSelect: document.getElementById('sortSelect'),
    marketplaceGrid: document.getElementById('marketplaceGrid'),
    marketplaceEmpty: document.getElementById('marketplaceEmpty'),

    // Wallet
    walletBalanceValue: document.getElementById('walletBalanceValue'),
    walletReconciliation: document.getElementById('walletReconciliation'),
    ledgerBody: document.getElementById('ledgerBody'),
    ledgerTable: document.getElementById('ledgerTable'),
    walletEmpty: document.getElementById('walletEmpty'),

    // My Sessions
    mySessionsList: document.getElementById('mySessionsList'),
    sessionsEmpty: document.getElementById('sessionsEmpty'),

    // Mentor Desk
    createOfferForm: document.getElementById('createOfferForm'),
    offerTitle: document.getElementById('offerTitle'),
    offerCategory: document.getElementById('offerCategory'),
    offerLevel: document.getElementById('offerLevel'),
    offerDuration: document.getElementById('offerDuration'),
    offerCost: document.getElementById('offerCost'),
    slotDatetimeInput: document.getElementById('slotDatetimeInput'),
    addSlotBtn: document.getElementById('addSlotBtn'),
    pendingSlotsList: document.getElementById('pendingSlotsList'),
    createOfferError: document.getElementById('createOfferError'),
    mentorBookingsList: document.getElementById('mentorBookingsList'),
    mentorBookingsEmpty: document.getElementById('mentorBookingsEmpty'),
    mentorOffersList: document.getElementById('mentorOffersList'),
    mentorOffersEmpty: document.getElementById('mentorOffersEmpty'),

    // Slot Modal
    slotModal: document.getElementById('slotModal'),
    slotModalTitle: document.getElementById('slotModalTitle'),
    slotModalMeta: document.getElementById('slotModalMeta'),
    slotModalAlert: document.getElementById('slotModalAlert'),
    slotModalList: document.getElementById('slotModalList'),
    closeSlotModalBtn: document.getElementById('closeSlotModalBtn'),

    // Confirm Modal
    confirmModal: document.getElementById('confirmModal'),
    confirmModalTitle: document.getElementById('confirmModalTitle'),
    confirmModalMessage: document.getElementById('confirmModalMessage'),
    closeConfirmModalBtn: document.getElementById('closeConfirmModalBtn'),
    confirmCancelBtn: document.getElementById('confirmCancelBtn'),
    confirmProceedBtn: document.getElementById('confirmProceedBtn'),

    toastContainer: document.getElementById('toastContainer')
  };

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDateTime(isoString) {
    const d = new Date(isoString);
    return d.toLocaleString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    els.toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 4500);
  }

  function openConfirmModal(title, message, onConfirm) {
    els.confirmModalTitle.textContent = title;
    els.confirmModalMessage.textContent = message;
    confirmCallback = onConfirm;
    els.confirmModal.classList.remove('hidden');
    els.confirmProceedBtn.focus();
  }

  function closeConfirmModal() {
    els.confirmModal.classList.add('hidden');
    confirmCallback = null;
  }

  function closeSlotModal() {
    els.slotModal.classList.add('hidden');
    els.slotModalAlert.classList.add('hidden');
    activeOfferIdInModal = null;
  }

  function populateStaticSelects() {
    Store.CATEGORIES.forEach((cat) => {
      const opt1 = new Option(cat, cat);
      const opt2 = new Option(cat, cat);
      els.categoryFilter.add(opt1);
      els.offerCategory.add(opt2);
    });

    Store.LEVELS.forEach((lvl) => {
      const opt1 = new Option(lvl, lvl);
      const opt2 = new Option(lvl, lvl);
      els.levelFilter.add(opt1);
      els.offerLevel.add(opt2);
    });
  }

  function switchTab(tabName) {
    activeTab = tabName;
    els.navButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    Object.entries(els.views).forEach(([key, section]) => {
      section.classList.toggle('active', key === tabName);
    });
  }

  function renderHeader() {
    const currentId = state.selectedMemberId;
    els.memberSelect.innerHTML = '';
    state.members.forEach((m) => {
      const opt = new Option(m.name, m.id, false, m.id === currentId);
      els.memberSelect.add(opt);
    });

    const bal = Store.getMemberBalance(state, currentId);
    els.headerBalance.textContent = `${bal} credit${bal === 1 ? '' : 's'}`;
  }

  function renderMarketplace() {
    const nowMs = Date.now();
    const query = els.searchInput.value.trim().toLowerCase();
    const cat = els.categoryFilter.value;
    const lvl = els.levelFilter.value;
    const sortBy = els.sortSelect.value;

    let list = state.offers.filter((offer) => {
      const mentor = Store.getMember(state, offer.mentorId);
      const mentorName = mentor ? mentor.name.toLowerCase() : '';
      const matchesSearch =
        !query ||
        offer.title.toLowerCase().includes(query) ||
        mentorName.includes(query);
      const matchesCat = !cat || offer.category === cat;
      const matchesLvl = !lvl || offer.level === lvl;
      return matchesSearch && matchesCat && matchesLvl;
    });

    if (sortBy === 'cost-asc') {
      list = list.slice().sort((a, b) => a.cost - b.cost);
    } else if (sortBy === 'cost-desc') {
      list = list.slice().sort((a, b) => b.cost - a.cost);
    } else if (sortBy === 'rating-desc') {
      list = list.slice().sort((a, b) => {
        const rA = Store.getOfferAverageRating(a).average;
        const rB = Store.getOfferAverageRating(b).average;
        return rB - rA;
      });
    }

    els.marketplaceGrid.innerHTML = '';
    if (list.length === 0) {
      els.marketplaceEmpty.classList.remove('hidden');
      return;
    }
    els.marketplaceEmpty.classList.add('hidden');

    list.forEach((offer) => {
      const mentor = Store.getMember(state, offer.mentorId);
      const openSlots = Store.getOpenSlots(offer, nowMs);
      const isFullyBooked = openSlots.length === 0;
      const isOwnOffer = offer.mentorId === state.selectedMemberId;
      const { average, count } = Store.getOfferAverageRating(offer);

      const ratingText = count > 0 ? `★ ${average} (${count})` : 'No ratings yet';
      const slotsBadge = isFullyBooked
        ? '<span class="badge badge-soldout">Fully Booked</span>'
        : `<span class="badge">${openSlots.length} open slot${openSlots.length === 1 ? '' : 's'}</span>`;

      let buttonHtml = '';
      if (isOwnOffer) {
        buttonHtml = `<button class="btn btn-outline btn-full" type="button" disabled>Your Offer</button>`;
      } else if (isFullyBooked) {
        buttonHtml = `<button class="btn btn-outline btn-full" type="button" disabled>Fully Booked</button>`;
      } else {
        buttonHtml = `<button class="btn btn-primary btn-full book-offer-btn" type="button" data-offer-id="${escapeHtml(offer.id)}">Book Session</button>`;
      }

      const card = document.createElement('article');
      card.className = 'offer-card';
      card.innerHTML = `
        <div>
          <div class="offer-top">
            <div>
              <h3 class="offer-title">${escapeHtml(offer.title)}</h3>
              <p class="offer-mentor">Mentor: ${escapeHtml(mentor ? mentor.name : 'Unknown')}</p>
            </div>
            <span class="badge badge-cost">${offer.cost} cr</span>
          </div>
          <div class="badges-row" style="margin-top:10px;">
            <span class="badge">${escapeHtml(offer.category)}</span>
            <span class="badge">${escapeHtml(offer.level)}</span>
            <span class="badge">${offer.duration} min</span>
            ${slotsBadge}
          </div>
        </div>
        <div>
          <div class="offer-meta">
            <span>${ratingText}</span>
            <span>${offer.cost} credit${offer.cost === 1 ? '' : 's'}</span>
          </div>
          <div style="margin-top:10px;">
            ${buttonHtml}
          </div>
        </div>
      `;
      els.marketplaceGrid.appendChild(card);
    });
  }

  function openSlotModal(offerId) {
    const offer = state.offers.find((o) => o.id === offerId);
    if (!offer) return;
    activeOfferIdInModal = offerId;
    const mentor = Store.getMember(state, offer.mentorId);
    const openSlots = Store.getOpenSlots(offer, Date.now());

    els.slotModalTitle.textContent = offer.title;
    els.slotModalMeta.textContent = `Mentor: ${mentor ? mentor.name : ''} • ${offer.duration} min • ${offer.cost} credit${offer.cost === 1 ? '' : 's'}`;
    els.slotModalAlert.classList.add('hidden');
    els.slotModalList.innerHTML = '';

    if (openSlots.length === 0) {
      els.slotModalList.innerHTML = '<li class="slot-picker-item">No available future slots for this offer.</li>';
    } else {
      openSlots.forEach((slot) => {
        const li = document.createElement('li');
        li.className = 'slot-picker-item';
        li.innerHTML = `
          <span>${escapeHtml(formatDateTime(slot.startTime))}</span>
          <button type="button" class="btn btn-primary btn-sm confirm-slot-book-btn" data-slot-id="${escapeHtml(slot.id)}">Confirm Book</button>
        `;
        els.slotModalList.appendChild(li);
      });
    }

    els.slotModal.classList.remove('hidden');
  }

  function renderWallet() {
    const memberId = state.selectedMemberId;
    const member = Store.getMember(state, memberId);
    const starting = member ? member.startingCredits : Store.STARTING_CREDITS;
    const ledgerEntries = Store.getMemberLedger(state, memberId);
    const ledgerSum = Store.getMemberLedgerSum(state, memberId);
    const balance = Store.getMemberBalance(state, memberId);

    els.walletBalanceValue.textContent = `${balance} credit${balance === 1 ? '' : 's'}`;
    const signSum = ledgerSum >= 0 ? `+${ledgerSum}` : `${ledgerSum}`;
    els.walletReconciliation.textContent = `Starting ${starting} + ledger sum (${signSum}) = ${balance}`;

    els.ledgerBody.innerHTML = '';
    if (ledgerEntries.length === 0) {
      els.ledgerTable.classList.add('hidden');
      els.walletEmpty.classList.remove('hidden');
      return;
    }

    els.ledgerTable.classList.remove('hidden');
    els.walletEmpty.classList.add('hidden');

    ledgerEntries.forEach((entry) => {
      const tr = document.createElement('tr');
      const amountClass = entry.amount >= 0 ? 'amount-pos' : 'amount-neg';
      const amountText = entry.amount >= 0 ? `+${entry.amount}` : `${entry.amount}`;
      tr.innerHTML = `
        <td>${escapeHtml(formatDateTime(entry.date))}</td>
        <td><span class="badge">${escapeHtml(entry.type)}</span></td>
        <td class="${amountClass}">${amountText}</td>
        <td>${escapeHtml(entry.description)} <span style="color:var(--text-muted)">(${escapeHtml(entry.bookingId)})</span></td>
      `;
      els.ledgerBody.appendChild(tr);
    });
  }

  function renderMySessions() {
    const memberId = state.selectedMemberId;
    const sessions = state.bookings
      .filter((b) => b.learnerId === memberId)
      .slice()
      .sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime());

    els.mySessionsList.innerHTML = '';
    if (sessions.length === 0) {
      els.sessionsEmpty.classList.remove('hidden');
      return;
    }
    els.sessionsEmpty.classList.add('hidden');

    sessions.forEach((booking) => {
      const offer = state.offers.find((o) => o.id === booking.offerId);
      const mentor = Store.getMember(state, booking.mentorId);
      const statusBadgeClass =
        booking.status === 'Booked'
          ? 'badge-booked'
          : booking.status === 'Completed'
            ? 'badge-completed'
            : 'badge-cancelled';

      let actionHtml = '';
      if (booking.status === 'Booked') {
        actionHtml = `
          <button type="button" class="btn btn-outline btn-sm cancel-booking-btn" data-booking-id="${escapeHtml(booking.bookingId)}">
            Cancel Session
          </button>
        `;
      } else if (booking.status === 'Completed') {
        if (booking.rating === null) {
          actionHtml = `
            <div class="rating-stars" role="group" aria-label="Rate this session">
              <span style="font-size:0.85rem;color:var(--text-muted);">Rate:</span>
              ${[1, 2, 3, 4, 5]
                .map(
                  (val) =>
                    `<button type="button" class="star-btn rate-booking-btn" data-booking-id="${escapeHtml(booking.bookingId)}" data-rating="${val}">${val}★</button>`
                )
                .join('')}
            </div>
          `;
        } else {
          actionHtml = `<span class="badge badge-completed">Rated ${booking.rating}★</span>`;
        }
      } else {
        actionHtml = `<span style="font-size:0.84rem;color:var(--text-muted);">Cancelled — cannot be modified</span>`;
      }

      const card = document.createElement('article');
      card.className = 'session-card';
      card.innerHTML = `
        <div class="session-main">
          <div>
            <div class="badges-row" style="margin-bottom:6px;">
              <span class="badge">${escapeHtml(booking.bookingId)}</span>
              <span class="badge ${statusBadgeClass}">${escapeHtml(booking.status)}</span>
              <span class="badge badge-cost">${booking.cost} credit${booking.cost === 1 ? '' : 's'}</span>
            </div>
            <h3 style="margin:0 0 4px;">${escapeHtml(offer ? offer.title : 'Skill Session')}</h3>
            <p style="margin:0;font-size:0.88rem;color:var(--text-muted);">
              Mentor: ${escapeHtml(mentor ? mentor.name : 'Unknown')} • ${escapeHtml(formatDateTime(booking.startTime))} (${booking.durationMinutes} min)
            </p>
          </div>
          <div class="session-actions">
            ${actionHtml}
          </div>
        </div>
      `;
      els.mySessionsList.appendChild(card);
    });
  }

  function renderPendingSlots() {
    els.pendingSlotsList.innerHTML = '';
    pendingSlots.forEach((slotIso, index) => {
      const li = document.createElement('li');
      li.className = 'pending-slot-item';
      li.innerHTML = `
        <span>${escapeHtml(formatDateTime(slotIso))}</span>
        <button type="button" class="btn btn-ghost btn-sm remove-pending-slot-btn" data-index="${index}">Remove</button>
      `;
      els.pendingSlotsList.appendChild(li);
    });
  }

  function renderMentorDesk() {
    const mentorId = state.selectedMemberId;

    // Bookings on mentor's offers sorted ascending by startTime
    const mentorBookings = state.bookings
      .filter((b) => b.mentorId === mentorId)
      .slice()
      .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());

    els.mentorBookingsList.innerHTML = '';
    if (mentorBookings.length === 0) {
      els.mentorBookingsEmpty.classList.remove('hidden');
    } else {
      els.mentorBookingsEmpty.classList.add('hidden');
      mentorBookings.forEach((booking) => {
        const offer = state.offers.find((o) => o.id === booking.offerId);
        const learner = Store.getMember(state, booking.learnerId);
        const statusBadgeClass =
          booking.status === 'Booked'
            ? 'badge-booked'
            : booking.status === 'Completed'
              ? 'badge-completed'
              : 'badge-cancelled';

        const actionBtn =
          booking.status === 'Completed'
            ? `<span class="badge badge-completed">Credited +${booking.cost}</span>`
            : `<button type="button" class="btn btn-primary btn-sm complete-booking-btn" data-booking-id="${escapeHtml(booking.bookingId)}">Mark Completed</button>`;

        const div = document.createElement('div');
        div.className = 'mentor-item';
        div.innerHTML = `
          <div>
            <div class="badges-row" style="margin-bottom:4px;">
              <span class="badge">${escapeHtml(booking.bookingId)}</span>
              <span class="badge ${statusBadgeClass}">${escapeHtml(booking.status)}</span>
            </div>
            <strong>${escapeHtml(offer ? offer.title : 'Skill Session')}</strong>
            <div style="font-size:0.84rem;color:var(--text-muted);">
              Learner: ${escapeHtml(learner ? learner.name : 'Unknown')} • ${escapeHtml(formatDateTime(booking.startTime))} • ${booking.cost} cr
            </div>
          </div>
          <div>
            ${actionBtn}
          </div>
        `;
        els.mentorBookingsList.appendChild(div);
      });
    }

    // Mentor's own offers
    const myOffers = state.offers.filter((o) => o.mentorId === mentorId);
    els.mentorOffersList.innerHTML = '';
    if (myOffers.length === 0) {
      els.mentorOffersEmpty.classList.remove('hidden');
    } else {
      els.mentorOffersEmpty.classList.add('hidden');
      myOffers.forEach((offer) => {
        const openCount = Store.getOpenSlots(offer, Date.now()).length;
        const { average, count } = Store.getOfferAverageRating(offer);
        const div = document.createElement('div');
        div.className = 'mentor-item';
        div.innerHTML = `
          <div>
            <strong>${escapeHtml(offer.title)}</strong>
            <div style="font-size:0.84rem;color:var(--text-muted);">
              ${escapeHtml(offer.category)} • ${escapeHtml(offer.level)} • ${offer.duration} min • ${offer.cost} cr • ${openCount}/${offer.slots.length} open slots
            </div>
          </div>
          <span class="badge">${count > 0 ? `★ ${average} (${count})` : 'No ratings'}</span>
        `;
        els.mentorOffersList.appendChild(div);
      });
    }
  }

  function renderAll() {
    renderHeader();
    renderMarketplace();
    renderWallet();
    renderMySessions();
    renderMentorDesk();
  }

  // Event Listeners
  els.navButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      switchTab(btn.dataset.tab);
    });
  });

  els.memberSelect.addEventListener('change', (e) => {
    const res = Store.selectMember(state, e.target.value);
    if (res.ok) {
      state = res.state;
      renderAll();
      const member = Store.getMember(state, state.selectedMemberId);
      showToast(`Switched to ${member.name}`);
    }
  });

  els.themeToggleBtn.addEventListener('click', () => {
    document.body.classList.toggle('dark');
  });

  els.resetDemoBtn.addEventListener('click', () => {
    openConfirmModal(
      'Reset Demo Data',
      'This will restore all 6 demo members, 15 skill offers, bookings, and ledger entries back to the initial state. Continue?',
      () => {
        state = Store.resetState(Date.now());
        pendingSlots = [];
        renderPendingSlots();
        closeSlotModal();
        renderAll();
        showToast('Demo data has been reset.');
      }
    );
  });

  // Marketplace filters
  els.searchInput.addEventListener('input', renderMarketplace);
  els.categoryFilter.addEventListener('change', renderMarketplace);
  els.levelFilter.addEventListener('change', renderMarketplace);
  els.sortSelect.addEventListener('change', renderMarketplace);

  // Marketplace book button delegation
  els.marketplaceGrid.addEventListener('click', (e) => {
    const btn = e.target.closest('.book-offer-btn');
    if (!btn) return;
    openSlotModal(btn.dataset.offerId);
  });

  // Slot modal booking
  els.slotModalList.addEventListener('click', (e) => {
    const btn = e.target.closest('.confirm-slot-book-btn');
    if (!btn || isBookingInFlight || !activeOfferIdInModal) return;

    isBookingInFlight = true;
    btn.disabled = true;
    const slotId = btn.dataset.slotId;

    const res = Store.bookSlot(state, {
      offerId: activeOfferIdInModal,
      slotId,
      learnerId: state.selectedMemberId,
      nowMs: Date.now()
    });

    isBookingInFlight = false;
    if (!res.ok) {
      btn.disabled = false;
      els.slotModalAlert.textContent = res.error;
      els.slotModalAlert.classList.remove('hidden');
      showToast(res.error, 'error');
      return;
    }

    state = res.state;
    closeSlotModal();
    renderAll();
    showToast(`Booked! Confirmation ID: ${res.booking.bookingId}`);
  });

  els.closeSlotModalBtn.addEventListener('click', closeSlotModal);
  els.slotModal.addEventListener('click', (e) => {
    if (e.target === els.slotModal) closeSlotModal();
  });

  // My Sessions actions (Cancel & Rate)
  els.mySessionsList.addEventListener('click', (e) => {
    const cancelBtn = e.target.closest('.cancel-booking-btn');
    if (cancelBtn) {
      const bookingId = cancelBtn.dataset.bookingId;
      const booking = state.bookings.find((b) => b.bookingId === bookingId);
      if (!booking) return;

      const refundAmount = Store.calculateRefundAmount(booking, Date.now());
      openConfirmModal(
        'Cancel Session',
        `Are you sure you want to cancel ${bookingId}? You will receive a refund of ${refundAmount} credit${refundAmount === 1 ? '' : 's'}.`,
        () => {
          const res = Store.cancelBooking(state, {
            bookingId,
            learnerId: state.selectedMemberId,
            nowMs: Date.now()
          });
          if (!res.ok) {
            showToast(res.error, 'error');
            return;
          }
          state = res.state;
          renderAll();
          showToast(`Session ${bookingId} cancelled. Refunded ${res.refundAmount} credit${res.refundAmount === 1 ? '' : 's'}.`);
        }
      );
      return;
    }

    const rateBtn = e.target.closest('.rate-booking-btn');
    if (rateBtn) {
      const bookingId = rateBtn.dataset.bookingId;
      const rating = Number(rateBtn.dataset.rating);
      const res = Store.rateBooking(state, {
        bookingId,
        learnerId: state.selectedMemberId,
        rating
      });
      if (!res.ok) {
        showToast(res.error, 'error');
        return;
      }
      state = res.state;
      renderAll();
      showToast(`Thank you! Rated ${rating}★ for ${bookingId}.`);
    }
  });

  // Mentor Desk: Add slot
  els.addSlotBtn.addEventListener('click', () => {
    els.createOfferError.classList.add('hidden');
    const val = els.slotDatetimeInput.value;
    if (!val) {
      els.createOfferError.textContent = 'Please pick a date and time before clicking Add slot.';
      els.createOfferError.classList.remove('hidden');
      return;
    }
    const ts = new Date(val).getTime();
    if (Number.isNaN(ts) || ts <= Date.now()) {
      els.createOfferError.textContent = 'Slot time must be in the future.';
      els.createOfferError.classList.remove('hidden');
      return;
    }
    const iso = new Date(ts).toISOString();
    if (pendingSlots.includes(iso)) {
      els.createOfferError.textContent = 'Duplicate time slot already added.';
      els.createOfferError.classList.remove('hidden');
      return;
    }
    pendingSlots.push(iso);
    els.slotDatetimeInput.value = '';
    renderPendingSlots();
  });

  els.pendingSlotsList.addEventListener('click', (e) => {
    const btn = e.target.closest('.remove-pending-slot-btn');
    if (!btn) return;
    const idx = Number(btn.dataset.index);
    pendingSlots.splice(idx, 1);
    renderPendingSlots();
  });

  // Mentor Desk: Create offer submit
  els.createOfferForm.addEventListener('submit', (e) => {
    e.preventDefault();
    els.createOfferError.classList.add('hidden');

    const res = Store.createOffer(state, {
      mentorId: state.selectedMemberId,
      title: els.offerTitle.value,
      category: els.offerCategory.value,
      level: els.offerLevel.value,
      duration: els.offerDuration.value,
      cost: els.offerCost.value,
      slotTimes: pendingSlots,
      nowMs: Date.now()
    });

    if (!res.ok) {
      els.createOfferError.textContent = res.error;
      els.createOfferError.classList.remove('hidden');
      showToast(res.error, 'error');
      return;
    }

    state = res.state;
    els.createOfferForm.reset();
    els.offerDuration.value = '60';
    els.offerCost.value = '2';
    pendingSlots = [];
    renderPendingSlots();
    renderAll();
    showToast(`Offer "${res.offer.title}" published!`);
  });

  // Mentor Desk: Mark Completed
  els.mentorBookingsList.addEventListener('click', (e) => {
    const btn = e.target.closest('.complete-booking-btn');
    if (!btn) return;
    const bookingId = btn.dataset.bookingId;

    const res = Store.completeBooking(state, {
      bookingId,
      mentorId: state.selectedMemberId,
      nowMs: Date.now()
    });

    if (!res.ok) {
      showToast(res.error, 'error');
      return;
    }

    state = res.state;
    renderAll();
    showToast(`Session ${bookingId} marked Completed! Credits added to your wallet.`);
  });

  // Confirm modal handlers
  els.closeConfirmModalBtn.addEventListener('click', closeConfirmModal);
  els.confirmCancelBtn.addEventListener('click', closeConfirmModal);
  els.confirmModal.addEventListener('click', (e) => {
    if (e.target === els.confirmModal) closeConfirmModal();
  });
  els.confirmProceedBtn.addEventListener('click', () => {
    const cb = confirmCallback;
    closeConfirmModal();
    if (typeof cb === 'function') cb();
  });

  // Keyboard Escape for modals
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!els.slotModal.classList.contains('hidden')) closeSlotModal();
      if (!els.confirmModal.classList.contains('hidden')) closeConfirmModal();
    }
  });

  // Initialize
  populateStaticSelects();
  renderAll();
})();
