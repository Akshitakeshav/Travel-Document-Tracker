import Document from '../models/Document.js';
import Trip from '../models/Trip.js';
import ApiError from '../utils/ApiError.js';
import { startOfUTCDate } from '../utils/dates.js';
import { serializeTrip } from '../utils/serializers.js';
import { getExpiryInfo } from './expiryService.js';

function dateOrThrow(value, label) {
  const parsed = startOfUTCDate(value);
  if (!parsed) throw new ApiError(422, `${label} is not a valid date.`);
  return parsed;
}

function ensureTripDates(entryDate, exitDate) {
  if (exitDate && exitDate.getTime() < entryDate.getTime()) {
    throw new ApiError(422, 'Exit date must be on or after the entry date.', [
      { field: 'exitDate', message: 'Exit date must be on or after the entry date.' },
    ]);
  }
}

async function ensureVisaBelongsToUser(userId, visaId) {
  if (!visaId) return null;
  const visa = await Document.findOne({ _id: visaId, user: userId, type: 'visa' });
  if (!visa) {
    throw new ApiError(422, 'The linked visa was not found in your documents.', [
      { field: 'visaDocument', message: 'Choose one of your saved visa documents.' },
    ]);
  }
  return visa._id;
}

async function populatedTrip(tripId) {
  return Trip.findById(tripId).populate('visaDocument', 'title expiryDate');
}

export async function listTripsOverview(userId, now = new Date()) {
  const [trips, visas] = await Promise.all([
    Trip.find({ user: userId })
      .populate('visaDocument', 'title expiryDate')
      .sort({ entryDate: -1 }),
    Document.find({ user: userId, type: 'visa' })
      .select('title expiryDate renewalLog')
      .sort({ expiryDate: 1 }),
  ]);

  const countryMap = new Map();
  for (const trip of trips) {
    const trimmed = trip.destinationCountry.trim();
    const key = trimmed.toLowerCase();
    const existing = countryMap.get(key) || {
      country: trimmed,
      visits: 0,
      firstEntryDate: trip.entryDate,
      lastEntryDate: trip.entryDate,
    };
    existing.visits += 1;
    if (trip.entryDate < existing.firstEntryDate) existing.firstEntryDate = trip.entryDate;
    if (trip.entryDate > existing.lastEntryDate) existing.lastEntryDate = trip.entryDate;
    countryMap.set(key, existing);
  }

  const countries = [...countryMap.values()].sort(
    (a, b) => b.visits - a.visits || a.country.localeCompare(b.country)
  );

  const tripList = trips.map(serializeTrip);

  const visaUsage = trips
    .filter((trip) => trip.visaDocument && trip.visaDocument.title)
    .map((trip) => ({
      id: `usage-${trip._id}`,
      tripId: String(trip._id),
      destinationCountry: trip.destinationCountry,
      entryDate: trip.entryDate,
      exitDate: trip.exitDate || null,
      visa: {
        id: String(trip.visaDocument._id),
        title: trip.visaDocument.title,
        expiryDate: trip.visaDocument.expiryDate,
      },
    }));

  const renewalLogs = visas
    .flatMap((visa) =>
      (visa.renewalLog || []).map((entry) => ({
        id: String(entry._id),
        visaId: String(visa._id),
        visaTitle: visa.title,
        currentExpiryDate: visa.expiryDate,
        previousExpiryDate: entry.previousExpiryDate,
        newExpiryDate: entry.newExpiryDate,
        note: entry.note || '',
        renewedAt: entry.renewedAt,
      }))
    )
    .sort((a, b) => new Date(b.renewedAt) - new Date(a.renewedAt));

  const visaOptions = visas.map((visa) => ({
    id: String(visa._id),
    title: visa.title,
    expiryDate: visa.expiryDate,
    ...getExpiryInfo(visa.expiryDate, now),
  }));

  return { trips: tripList, countries, visaUsage, renewalLogs, visaOptions };
}

export async function createTrip({ userId, data }) {
  const entryDate = dateOrThrow(data.entryDate, 'Entry date');
  const exitDate = data.exitDate ? dateOrThrow(data.exitDate, 'Exit date') : null;
  ensureTripDates(entryDate, exitDate);
  const visaId = await ensureVisaBelongsToUser(userId, data.visaDocument);

  const created = await Trip.create({
    user: userId,
    destinationCountry: data.destinationCountry,
    city: data.city || '',
    entryDate,
    exitDate,
    purpose: data.purpose || 'tourism',
    visaDocument: visaId,
    notes: data.notes || '',
  });

  const populated = await populatedTrip(created._id);
  return { trip: serializeTrip(populated) };
}

export async function updateTrip({ userId, tripId, data }) {
  const trip = await Trip.findOne({ _id: tripId, user: userId });
  if (!trip) throw new ApiError(404, 'Trip not found.');

  const entryDate = data.entryDate !== undefined ? dateOrThrow(data.entryDate, 'Entry date') : trip.entryDate;
  const exitDate =
    data.exitDate !== undefined
      ? data.exitDate
        ? dateOrThrow(data.exitDate, 'Exit date')
        : null
      : trip.exitDate;
  ensureTripDates(entryDate, exitDate);

  if (data.visaDocument !== undefined) {
    trip.visaDocument = await ensureVisaBelongsToUser(userId, data.visaDocument);
  }

  trip.destinationCountry = data.destinationCountry ?? trip.destinationCountry;
  trip.city = data.city ?? trip.city;
  trip.entryDate = entryDate;
  trip.exitDate = exitDate;
  trip.purpose = data.purpose ?? trip.purpose;
  trip.notes = data.notes ?? trip.notes;
  await trip.save();

  const populated = await populatedTrip(trip._id);
  return { trip: serializeTrip(populated) };
}

export async function deleteTrip(userId, tripId) {
  const deleted = await Trip.findOneAndDelete({ _id: tripId, user: userId });
  if (!deleted) throw new ApiError(404, 'Trip not found.');
}
