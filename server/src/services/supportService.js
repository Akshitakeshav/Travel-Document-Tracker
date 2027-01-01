import SupportQuery from '../models/SupportQuery.js';
import ApiError from '../utils/ApiError.js';
import { serializeSupportQuery } from '../utils/serializers.js';

const REPLY_POPULATE = { path: 'reply.repliedBy', select: 'name' };

export async function listOwnQueries(userId) {
  const queries = await SupportQuery.find({ user: userId })
    .populate(REPLY_POPULATE)
    .sort({ createdAt: -1 });
  return queries.map(serializeSupportQuery);
}

export async function createQuery(userId, data) {
  const created = await SupportQuery.create({
    user: userId,
    subject: data.subject,
    category: data.category || 'other',
    message: data.message,
  });
  const populated = await SupportQuery.findById(created._id).populate(REPLY_POPULATE);
  return serializeSupportQuery(populated);
}

export async function listAllQueries({ status } = {}) {
  const query = {};
  if (status) query.status = status;
  const queries = await SupportQuery.find(query)
    .populate([
      { path: 'user', select: 'name email' },
      REPLY_POPULATE,
    ])
    .sort({ createdAt: -1 });
  return queries.map(serializeSupportQuery);
}

export async function replyToQuery({ queryId, message, adminId }) {
  const query = await SupportQuery.findById(queryId);
  if (!query) throw new ApiError(404, 'Support query not found.');

  query.reply = {
    message,
    repliedBy: adminId,
    repliedAt: new Date(),
  };
  query.status = 'answered';
  await query.save();

  const populated = await SupportQuery.findById(query._id).populate([
    { path: 'user', select: 'name email' },
    REPLY_POPULATE,
  ]);
  return serializeSupportQuery(populated);
}
