import asyncHandler from '../utils/asyncHandler.js';
import {
  createQuery,
  listAllQueries,
  listOwnQueries,
  replyToQuery,
} from '../services/supportService.js';

export const listMine = asyncHandler(async (req, res) => {
  const queries = await listOwnQueries(req.user._id);
  res.json({ success: true, data: queries });
});

export const create = asyncHandler(async (req, res) => {
  const query = await createQuery(req.user._id, req.body);
  res.status(201).json({ success: true, data: query });
});

export const adminList = asyncHandler(async (req, res) => {
  const queries = await listAllQueries({ status: req.query.status });
  res.json({ success: true, data: queries });
});

export const adminReply = asyncHandler(async (req, res) => {
  const query = await replyToQuery({
    queryId: req.params.id,
    message: req.body.message,
    adminId: req.user._id,
  });
  res.json({ success: true, data: query });
});
