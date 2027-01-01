import Document from '../models/Document.js';
import ReminderSetting from '../models/ReminderSetting.js';
import Trip from '../models/Trip.js';
import { toISODate, todayFor } from '../utils/dates.js';
import { serializeDocument, serializeTrip } from '../utils/serializers.js';

export async function getDashboardData(user, now = new Date()) {
  const [documentsRaw, tripsRaw, settings] = await Promise.all([
    Document.find({ user: user._id }).sort({ expiryDate: 1, createdAt: -1 }),
    Trip.find({ user: user._id })
      .populate('visaDocument', 'title expiryDate')
      .sort({ entryDate: 1 }),
    ReminderSetting.findOne({ user: user._id }).lean(),
  ]);

  const documents = documentsRaw.map((document) => serializeDocument(document, now));
  const counts = { valid: 0, expiring_soon: 0, expired: 0 };
  documents.forEach((document) => {
    counts[document.status] += 1;
  });

  const trips = tripsRaw.map(serializeTrip);
  const todayIso = toISODate(todayFor(now));

  const upcomingTrips = trips
    .filter((trip) => toISODate(trip.entryDate) >= todayIso)
    .sort((a, b) => new Date(a.entryDate) - new Date(b.entryDate));

  const activeTrips = trips.filter(
    (trip) =>
      toISODate(trip.entryDate) <= todayIso &&
      (!trip.exitDate || toISODate(trip.exitDate) >= todayIso)
  );

  const overstayWarnings = documents
    .filter((document) => document.overstay)
    .map((document) => ({
      documentId: document.id,
      title: document.title,
      type: document.type,
      typeLabel: document.typeLabel,
      expiryDate: document.expiryDate,
      ...document.overstay,
    }));

  const reminderOffsets = Array.isArray(settings?.offsetsDays) && settings.offsetsDays.length > 0
    ? [...settings.offsetsDays].sort((a, b) => b - a)
    : [90, 60, 30];

  return {
    summary: {
      totalDocuments: documents.length,
      valid: counts.valid,
      expiringSoon: counts.expiring_soon,
      expired: counts.expired,
      upcomingTrips: upcomingTrips.length,
      activeTrips: activeTrips.length,
      overstayWarnings: overstayWarnings.length,
      remindersEnabled: settings?.emailEnabled ?? true,
      reminderOffsets,
    },
    documents: documents.slice(0, 6),
    overstayWarnings,
    upcomingTrips: upcomingTrips.slice(0, 4),
  };
}
