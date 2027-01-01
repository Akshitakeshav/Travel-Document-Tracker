import DestinationRequirement from '../models/DestinationRequirement.js';
import Document from '../models/Document.js';
import ApiError from '../utils/ApiError.js';
import { serializeDestination, serializeDocument } from '../utils/serializers.js';

export function countryKey(country) {
  return String(country || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function normalizeItems(items) {
  return (items || []).map((item) => ({
    label: item.label.trim(),
    details: (item.details || '').trim(),
    required: item.required !== false,
  }));
}

async function populatedDestination(id) {
  return DestinationRequirement.findById(id).populate('updatedBy', 'name');
}

export async function listDestinationsForAdmin() {
  const destinations = await DestinationRequirement.find()
    .populate('updatedBy', 'name')
    .sort({ country: 1 });
  return destinations.map(serializeDestination);
}

export async function listDestinationsForUsers() {
  const destinations = await DestinationRequirement.find().sort({ country: 1 }).lean();
  return destinations.map((item) => ({
    id: String(item._id),
    country: item.country,
    notes: item.notes || '',
    itemCount: (item.items || []).length,
    updatedAt: item.updatedAt,
  }));
}

export async function createDestination({ data, adminId }) {
  const key = countryKey(data.country);
  const existing = await DestinationRequirement.findOne({ countryKey: key });
  if (existing) throw new ApiError(409, 'A checklist for this country already exists.');

  const created = await DestinationRequirement.create({
    country: data.country.trim(),
    countryKey: key,
    notes: data.notes || '',
    items: normalizeItems(data.items),
    updatedBy: adminId,
  });
  return serializeDestination(await populatedDestination(created._id));
}

export async function updateDestination({ id, data, adminId }) {
  const destination = await DestinationRequirement.findById(id);
  if (!destination) throw new ApiError(404, 'Destination checklist not found.');

  if (data.country !== undefined) {
    const key = countryKey(data.country);
    const duplicate = await DestinationRequirement.findOne({ countryKey: key, _id: { $ne: destination._id } });
    if (duplicate) throw new ApiError(409, 'A checklist for this country already exists.');
    destination.country = data.country.trim();
    destination.countryKey = key;
  }
  if (data.notes !== undefined) destination.notes = data.notes;
  if (data.items !== undefined) destination.items = normalizeItems(data.items);
  destination.updatedBy = adminId;

  await destination.save();
  return serializeDestination(await populatedDestination(destination._id));
}

export async function deleteDestination(id) {
  const deleted = await DestinationRequirement.findByIdAndDelete(id);
  if (!deleted) throw new ApiError(404, 'Destination checklist not found.');
}

export async function getDestinationForUser({ id, userId, now = new Date() }) {
  const destination = await DestinationRequirement.findById(id).populate('updatedBy', 'name');
  if (!destination) throw new ApiError(404, 'Destination checklist not found.');

  const key = destination.countryKey;
  const documents = await Document.find({ user: userId }).sort({ expiryDate: 1 });
  const myDocuments = documents
    .filter((document) => countryKey(document.country) === key)
    .map((document) => serializeDocument(document, now));

  return {
    destination: serializeDestination(destination),
    myDocuments,
  };
}
