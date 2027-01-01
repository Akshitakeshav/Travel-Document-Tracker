import asyncHandler from '../utils/asyncHandler.js';
import {
  createTrip,
  deleteTrip,
  listTripsOverview,
  updateTrip,
} from '../services/tripService.js';

export const list = asyncHandler(async (req, res) => {
  const data = await listTripsOverview(req.user._id);
  res.json({ success: true, data });
});

export const create = asyncHandler(async (req, res) => {
  const { trip } = await createTrip({ userId: req.user._id, data: req.body });
  res.status(201).json({ success: true, data: trip });
});

export const update = asyncHandler(async (req, res) => {
  const { trip } = await updateTrip({
    userId: req.user._id,
    tripId: req.params.id,
    data: req.body,
  });
  res.json({ success: true, data: trip });
});

export const remove = asyncHandler(async (req, res) => {
  await deleteTrip(req.user._id, req.params.id);
  res.json({ success: true, data: { message: 'Trip deleted.' } });
});
