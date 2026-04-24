const app = document.querySelector("#app");

const state = {
  route: "home",
  search: {
    from: "Nairobi",
    to: "Dubai",
    departureDate: "2026-05-18",
    returnDate: "2026-05-26",
    passengers: "2 adults",
    cabinClass: "Economy",
  },
  filters: {
    maxPrice: 980,
    stops: ["Non-stop", "1 stop"],
    airlines: [],
    times: ["Morning", "Afternoon", "Evening"],
    sort: "Cheapest",
  },
  selectedFlightId: null,
  passenger: null,
  paymentMethod: "card",
  booking: null,
};

const flights = [
  {
    id: "KQ201",
    airline: "Kenya Airways",
    logo: "KQ",
    from: "NBO",
    to: "DXB",
    departure: "06:45",
    arrival: "13:20",
    duration: "5h 35m",
    stops: "Non-stop",
    stopCount: 0,
    departWindow: "Morning",
    price: 420,
    bestValueScore: 94,
    itinerary: ["Nairobi (NBO)", "Dubai (DXB)"],
    baggage: "1 x 23kg checked bag + 7kg cabin",
    fareRules: "Partially refundable with airline penalty",
    seats: "6 seats left at this fare",
  },
  {
    id: "ET817",
    airline: "Ethiopian Airlines",
    logo: "ET",
    from: "NBO",
    to: "DXB",
    departure: "09:10",
    arrival: "17:40",
    duration: "7h 30m",
    stops: "1 stop",
    stopCount: 1,
    departWindow: "Morning",
    price: 310,
    bestValueScore: 90,
    itinerary: ["Nairobi (NBO)", "Addis Ababa (ADD)", "Dubai (DXB)"],
    baggage: "2 x 23kg checked bags + 7kg cabin",
    fareRules: "Changes allowed, non-refundable",
    seats: "9 seats left",
  },
  {
    id: "EK722",
    airline: "Emirates",
    logo: "EK",
    from: "NBO",
    to: "DXB",
    departure: "15:30",
    arrival: "22:05",
    duration: "5h 35m",
    stops: "Non-stop",
    stopCount: 0,
    departWindow: "Afternoon",
    price: 560,
    bestValueScore: 96,
    itinerary: ["Nairobi (NBO)", "Dubai (DXB)"],
    baggage: "1 x 25kg checked bag + 7kg cabin",
    fareRules: "Refundable for travel credit",
    seats: "4 seats left",
  },
  {
    id: "QR1342",
    airline: "Qatar Airways",
    logo: "QR",
    from: "NBO",
    to: "DXB",
    departure: "19:40",
    arrival: "03:25",
    duration: "6h 45m",
    stops: "1 stop",
    stopCount: 1,
    departWindow: "Evening",
    price: 355,
    bestValueScore: 92,
    itinerary: ["Nairobi (NBO)", "Doha (DOH)", "Dubai (DXB)"],
    baggage: "1 x 25kg checked bag + 7kg cabin",
    fareRules: "Non-refundable after ticketing",
    seats: "12 seats left",
  },
];

state.filters.airlines = [...new Set(flights.map((flight) => flight.airline))];

function getTemplate(id) {
  return document.querySelector(`#${id}`).content.cloneNode(true);
}

function setRoute(route) {
  state.route = route;
  window.location.hash = route;
  render();
}

function getSelectedFlight() {
  return flights.find((flight) => flight.id === state.selectedFlightId) || flights[0];
}

function flightMatchesSearch(flight) {
  const normalizedFrom = state.search.from.trim().toLowerCase();
  const normalizedTo = state.search.to.trim().toLowerCase();
  return (
    flight.itinerary[0].toLowerCase().includes(normalizedFrom) &&
    flight.itinerary[flight.itinerary.length - 1].toLowerCase().includes(normalizedTo)
  );
}

function getFilteredFlights() {
  return flights
    .filter((flight) => flightMatchesSearch(flight))
    .filter((flight) => flight.price <= state.filters.maxPrice)
    .filter((flight) => state.filters.stops.includes(flight.stops))
    .filter((flight) => state.filters.airlines.includes(flight.airline))
    .filter((flight) => state.filters.times.includes(flight.departWindow))
    .sort((left, right) => {
      if (state.filters.sort === "Fastest") {
        return parseDuration(left.duration) - parseDuration(right.duration);
      }

      if (state.filters.sort === "Best value") {
        return right.bestValueScore - left.bestValueScore;
      }

      return left.price - right.price;
    });
}

function parseDuration(duration) {
  const [hoursPart, minutesPart] = duration.split(" ");
  const hours = Number(hoursPart.replace("h", ""));
  const minutes = Number(minutesPart.replace("m", ""));
  return hours * 60 + minutes;
}

function renderHome() {
  app.replaceChildren(getTemplate("home-template"));
  const form = document.querySelector("#search-form");
  Object.entries(state.search).forEach(([key, value]) => {
    const field = form.elements.namedItem(key);
    if (field) field.value = value;
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const formData = new FormData(form);
    const nextSearch = Object.fromEntries(formData.entries());
    const errorNode = document.querySelector("#search-error");

    if (!nextSearch.from || !nextSearch.to || !nextSearch.departureDate || !nextSearch.returnDate) {
      errorNode.textContent = "Fill in origin, destination, and both travel dates.";
      return;
    }

    if (nextSearch.returnDate < nextSearch.departureDate) {
      errorNode.textContent = "Return date must be after the departure date.";
      return;
    }

    errorNode.textContent = "";
    state.search = nextSearch;
    state.selectedFlightId = null;
    setRoute("results");
  });
}

function renderResults() {
  app.replaceChildren(getTemplate("results-template"));
  const summary = document.querySelector("#results-summary");
  const list = document.querySelector("#results-list");
  const empty = document.querySelector("#empty-state");
  const loading = document.querySelector("#loading-state");
  const airlinesRoot = document.querySelector("#airline-filters");
  const priceRange = document.querySelector("#price-range");
  const priceOutput = document.querySelector("#price-output");

  summary.textContent = `${state.search.from} to ${state.search.to} • ${state.search.departureDate} to ${state.search.returnDate} • ${state.search.passengers} • ${state.search.cabinClass}`;

  [...new Set(flights.map((flight) => flight.airline))].forEach((airline) => {
    const row = document.createElement("label");
    row.className = "check-row";
    row.innerHTML = `<input type="checkbox" name="airline" value="${airline}" ${
      state.filters.airlines.includes(airline) ? "checked" : ""
    } /> ${airline}`;
    airlinesRoot.append(row);
  });

  priceRange.value = String(state.filters.maxPrice);
  priceOutput.textContent = `Up to $${state.filters.maxPrice}`;

  const renderCards = () => {
    list.replaceChildren();
    const items = getFilteredFlights();
    empty.hidden = items.length !== 0;

    items.forEach((flight) => {
      const article = document.createElement("article");
      article.innerHTML = `
        <div class="card-top">
          <div class="airline-badge">
            <span class="airline-logo">${flight.logo}</span>
            <div>
              <strong>${flight.airline}</strong>
              <div>${flight.id}</div>
            </div>
          </div>
          <div>
            <div class="price">$${flight.price}</div>
            <small>${state.search.cabinClass} fare</small>
          </div>
        </div>
        <div class="flight-track">
          <div>
            <strong>${flight.departure}</strong>
            <span>${flight.from}</span>
          </div>
          <div>
            <div class="track-line"></div>
            <small>${flight.duration}</small>
          </div>
          <div>
            <strong>${flight.arrival}</strong>
            <span>${flight.to}</span>
          </div>
        </div>
        <div class="flight-meta">
          <span>${flight.stops}</span>
          <span>${flight.departWindow} departure</span>
          <span>${flight.baggage}</span>
        </div>
        <div class="flight-actions">
          <button class="ghost-button" data-details="${flight.id}" type="button">Flight Details</button>
          <button class="primary-button" data-select="${flight.id}" type="button">Select Flight</button>
        </div>
      `;
      list.append(article);
    });

    list.querySelectorAll("[data-select]").forEach((button) => {
      button.addEventListener("click", () => {
        state.selectedFlightId = button.dataset.select;
        setRoute("passenger");
      });
    });

    list.querySelectorAll("[data-details]").forEach((button) => {
      button.addEventListener("click", () => {
        state.selectedFlightId = button.dataset.details;
        setRoute("details");
      });
    });
  };

  setTimeout(() => {
    loading.textContent = "Live fares updated";
    renderCards();
  }, 700);

  document.querySelectorAll("[name='stops']").forEach((node) => {
    node.addEventListener("change", () => {
      state.filters.stops = [...document.querySelectorAll("[name='stops']:checked")].map((input) => input.value);
      renderCards();
    });
  });

  document.querySelectorAll("[name='time']").forEach((node) => {
    node.addEventListener("change", () => {
      state.filters.times = [...document.querySelectorAll("[name='time']:checked")].map((input) => input.value);
      renderCards();
    });
  });

  document.querySelectorAll("[name='airline']").forEach((node) => {
    node.addEventListener("change", () => {
      state.filters.airlines = [...document.querySelectorAll("[name='airline']:checked")].map((input) => input.value);
      renderCards();
    });
  });

  document.querySelectorAll(".sort-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      document.querySelectorAll(".sort-chip").forEach((node) => node.classList.remove("active"));
      chip.classList.add("active");
      state.filters.sort = chip.dataset.sort;
      renderCards();
    });
  });

  priceRange.addEventListener("input", () => {
    state.filters.maxPrice = Number(priceRange.value);
    priceOutput.textContent = `Up to $${state.filters.maxPrice}`;
    renderCards();
  });

  document.querySelector("#reset-filters").addEventListener("click", () => {
    state.filters = {
      maxPrice: 980,
      stops: ["Non-stop", "1 stop"],
      airlines: [...new Set(flights.map((flight) => flight.airline))],
      times: ["Morning", "Afternoon", "Evening"],
      sort: "Cheapest",
    };
    renderResults();
  });

  document.querySelectorAll("[data-route]").forEach((button) => {
    button.addEventListener("click", () => setRoute(button.dataset.route));
  });
}

function renderDetails() {
  const flight = getSelectedFlight();
  app.replaceChildren(getTemplate("details-template"));
  const content = document.querySelector("#details-content");

  content.innerHTML = `
    <div class="detail-panel">
      <article class="detail-box">
        <h2>${flight.airline} ${flight.id}</h2>
        <p>${state.search.from} to ${state.search.to} on ${state.search.departureDate}</p>
        <div class="flight-track">
          <div>
            <strong>${flight.departure}</strong>
            <span>${flight.itinerary[0]}</span>
          </div>
          <div>
            <div class="track-line"></div>
            <small>${flight.duration}</small>
          </div>
          <div>
            <strong>${flight.arrival}</strong>
            <span>${flight.itinerary[flight.itinerary.length - 1]}</span>
          </div>
        </div>
      </article>
      <article class="detail-box">
        <h2>Full itinerary</h2>
        <p>${flight.itinerary.join(" → ")}</p>
        <p><strong>Stops:</strong> ${flight.stops}</p>
        <p><strong>Seat availability:</strong> ${flight.seats}</p>
      </article>
      <article class="detail-box">
        <h2>Fare and baggage</h2>
        <p><strong>Baggage:</strong> ${flight.baggage}</p>
        <p><strong>Fare rules:</strong> ${flight.fareRules}</p>
      </article>
    </div>
    <aside class="summary-card">
      <h2>Price summary</h2>
      <div class="summary-row">
        <strong>$${flight.price}</strong>
        <span>${state.search.cabinClass} fare</span>
      </div>
      <p>${state.search.passengers} • flexible change guidance shown before payment.</p>
      <button class="primary-button" id="continue-booking" type="button">Continue Booking</button>
    </aside>
  `;

  document.querySelector("#continue-booking").addEventListener("click", () => setRoute("passenger"));
}

function renderPassenger() {
  const flight = getSelectedFlight();
  app.replaceChildren(getTemplate("passenger-template"));
  const summary = document.querySelector("#passenger-summary");
  summary.innerHTML = `
    <h2>Trip summary</h2>
    <p><strong>${flight.airline}</strong> ${flight.id}</p>
    <p>${state.search.from} to ${state.search.to}</p>
    <p>${state.search.departureDate} • ${state.search.passengers}</p>
    <div class="price-line">
      <span>Total</span>
      <strong>$${flight.price}</strong>
    </div>
  `;

  const form = document.querySelector("#passenger-form");
  if (state.passenger) {
    Object.entries(state.passenger).forEach(([key, value]) => {
      const field = form.elements.namedItem(key);
      if (field) field.value = value;
    });
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form).entries());
    const errorNode = document.querySelector("#passenger-error");

    if (Object.values(data).some((value) => !String(value).trim())) {
      errorNode.textContent = "Complete every passenger and contact field before continuing.";
      return;
    }

    if (!/^\S+@\S+\.\S+$/.test(data.email)) {
      errorNode.textContent = "Enter a valid email address.";
      return;
    }

    if (data.phone.replace(/\D/g, "").length < 10) {
      errorNode.textContent = "Enter a valid phone number with country code where possible.";
      return;
    }

    if (String(data.documentId).trim().length < 6) {
      errorNode.textContent = "Passport or ID number looks too short.";
      return;
    }

    errorNode.textContent = "";
    state.passenger = data;
    setRoute("payment");
  });
}

function paymentFieldsTemplate() {
  if (state.paymentMethod === "mpesa") {
    return `
      <label>
        <span>M-Pesa phone number</span>
        <input name="mpesaPhone" placeholder="+254 700 000000" required />
      </label>
      <label>
        <span>Account reference</span>
        <input name="reference" value="${getSelectedFlight().id}" required />
      </label>
    `;
  }

  return `
    <label>
      <span>Cardholder name</span>
      <input name="cardName" required />
    </label>
    <label>
      <span>Card number</span>
      <input name="cardNumber" placeholder="4111 1111 1111 1111" required />
    </label>
    <label>
      <span>Expiry</span>
      <input name="expiry" placeholder="MM/YY" required />
    </label>
    <label>
      <span>CVV</span>
      <input name="cvv" placeholder="123" required />
    </label>
  `;
}

function renderPayment() {
  const flight = getSelectedFlight();
  app.replaceChildren(getTemplate("payment-template"));
  const fields = document.querySelector("#payment-fields");
  const summary = document.querySelector("#payment-summary");

  fields.innerHTML = paymentFieldsTemplate();
  document.querySelectorAll(".segment").forEach((segment) => {
    if (segment.dataset.method === state.paymentMethod) {
      segment.classList.add("active");
    }

    segment.addEventListener("click", () => {
      state.paymentMethod = segment.dataset.method;
      renderPayment();
    });
  });

  summary.innerHTML = `
    <h2>Price breakdown</h2>
    <div class="price-line"><span>Base fare</span><strong>$${flight.price - 42}</strong></div>
    <div class="price-line"><span>Taxes and fees</span><strong>$42</strong></div>
    <div class="price-line"><span>Total due</span><strong>$${flight.price}</strong></div>
    <p>${state.paymentMethod === "mpesa" ? "A payment prompt will be sent to the traveller’s phone." : "Card payment is secured in this mock flow."}</p>
  `;

  const form = document.querySelector("#payment-form");
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form).entries());
    const errorNode = document.querySelector("#payment-error");

    if (Object.values(data).some((value) => !String(value).trim())) {
      errorNode.textContent = "Complete all payment fields.";
      return;
    }

    if (state.paymentMethod === "card") {
      if (data.cardNumber.replace(/\s/g, "").length < 13) {
        errorNode.textContent = "Card number is incomplete.";
        return;
      }

      if (!/^\d{2}\/\d{2}$/.test(data.expiry)) {
        errorNode.textContent = "Expiry should use MM/YY format.";
        return;
      }

      if (!/^\d{3,4}$/.test(data.cvv)) {
        errorNode.textContent = "CVV must be 3 or 4 digits.";
        return;
      }
    }

    if (state.paymentMethod === "mpesa" && data.mpesaPhone.replace(/\D/g, "").length < 10) {
      errorNode.textContent = "Enter a valid M-Pesa phone number.";
      return;
    }

    errorNode.textContent = "";
    state.booking = {
      pnr: `ST${Math.floor(100000 + Math.random() * 900000)}`,
      flightId: flight.id,
      total: flight.price,
      email: state.passenger?.email || "traveller@example.com",
      method: state.paymentMethod === "mpesa" ? "M-Pesa" : "Card",
    };
    setRoute("confirmation");
  });
}

function renderConfirmation() {
  const flight = getSelectedFlight();
  app.replaceChildren(getTemplate("confirmation-template"));
  document.querySelector(
    "#confirmation-message",
  ).textContent = `PNR ${state.booking.pnr} is confirmed for ${state.passenger.firstName} ${state.passenger.lastName}. A confirmation email has been sent to ${state.booking.email}.`;

  document.querySelector("#confirmation-grid").innerHTML = `
    <article>
      <h2>Flight summary</h2>
      <strong>${flight.airline} ${flight.id}</strong>
      <span>${state.search.from} to ${state.search.to}</span>
      <span>${state.search.departureDate}</span>
    </article>
    <article>
      <h2>Payment</h2>
      <strong>$${state.booking.total}</strong>
      <span>Paid via ${state.booking.method}</span>
      <span>Traveller: ${state.search.passengers}</span>
    </article>
    <article>
      <h2>Next steps</h2>
      <strong>Ticket issued</strong>
      <span>Baggage: ${flight.baggage}</span>
      <span>Fare rules: ${flight.fareRules}</span>
    </article>
  `;

  document.querySelector("#download-ticket").addEventListener("click", () => {
    const content = buildTicketPdf([
      "Sisi Travel Ticket",
      `PNR: ${state.booking.pnr}`,
      `Passenger: ${state.passenger.firstName} ${state.passenger.lastName}`,
      `Flight: ${flight.airline} ${flight.id}`,
      `Route: ${state.search.from} to ${state.search.to}`,
      `Date: ${state.search.departureDate}`,
      `Total Paid: $${state.booking.total}`,
    ]);
    const blob = new Blob([content], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${state.booking.pnr}.pdf`;
    link.click();
    URL.revokeObjectURL(url);
  });

  document.querySelectorAll("[data-route]").forEach((button) => {
    button.addEventListener("click", () => setRoute(button.dataset.route));
  });
}

function buildTicketPdf(lines) {
  const escapedLines = lines.map((line) => line.replace(/[()\\]/g, "\\$&"));
  const textCommands = escapedLines
    .map((line, index) => `1 0 0 1 50 ${770 - index * 24} Tm (${line}) Tj`)
    .join("\n");
  const stream = `BT\n/F1 16 Tf\n${textCommands}\nET`;
  const objects = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj",
    "2 0 obj\n<< /Type /Pages /Count 1 /Kids [3 0 R] >>\nendobj",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj",
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj",
    `5 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj`,
  ];

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object) => {
    offsets.push(pdf.length);
    pdf += `${object}\n`;
  });

  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  offsets.slice(1).forEach((offset) => {
    pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  });
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;
  return pdf;
}

function renderAccount() {
  app.replaceChildren(getTemplate("account-template"));
  const bookingList = document.querySelector("#booking-list");
  const profileName = document.querySelector("#profile-name");

  if (state.passenger) {
    profileName.textContent = `${state.passenger.firstName} ${state.passenger.lastName}`;
  }

  if (!state.booking) {
    bookingList.innerHTML = "<p>No bookings yet. Search for a flight to create the first booking record.</p>";
    return;
  }

  const flight = getSelectedFlight();
  bookingList.innerHTML = `
    <article class="booking-item">
      <div>
        <strong>${state.booking.pnr}</strong>
        <p>${flight.airline} ${flight.id} • ${state.search.from} to ${state.search.to}</p>
      </div>
      <span>$${state.booking.total}</span>
    </article>
  `;
}

function renderHelp() {
  app.replaceChildren(getTemplate("help-template"));
}

function attachGlobalNav() {
  document.querySelectorAll(".main-nav a, .brand").forEach((link) => {
    link.addEventListener("click", (event) => {
      const href = link.getAttribute("href");
      if (!href?.startsWith("#")) return;
      event.preventDefault();
      setRoute(href.slice(1));
    });
  });
}

function render() {
  const route = window.location.hash.replace("#", "") || state.route;
  state.route = route;

  if (route === "results") renderResults();
  else if (route === "details") renderDetails();
  else if (route === "passenger") renderPassenger();
  else if (route === "payment") renderPayment();
  else if (route === "confirmation" && state.booking) renderConfirmation();
  else if (route === "account") renderAccount();
  else if (route === "help") renderHelp();
  else renderHome();

  attachGlobalNav();
}

window.addEventListener("hashchange", render);
render();
