import asyncHandler from '../utils/asyncHandler.js';
import { buildDestinationChecklistPdf } from '../services/pdfService.js';
import {
  createDestination,
  deleteDestination,
  getDestinationForUser,
  listDestinationsForAdmin,
  listDestinationsForUsers,
  updateDestination,
} from '../services/destinationService.js';

export const list = asyncHandler(async (_req, res) => {
  const destinations = await listDestinationsForUsers();
  res.json({ success: true, data: destinations });
});

export const getOne = asyncHandler(async (req, res) => {
  const data = await getDestinationForUser({ id: req.params.id, userId: req.user._id });
  res.json({ success: true, data });
});

export const downloadChecklist = asyncHandler(async (req, res) => {
  const { destination, myDocuments } = await getDestinationForUser({
    id: req.params.id,
    userId: req.user._id,
  });
  const pdf = await buildDestinationChecklistPdf({
    user: { name: req.user.name, email: req.user.email },
    destination,
    documents: myDocuments,
    generatedAt: new Date(),
  });

  const slug =
    destination.country
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'destination';
  const filename = `destination-checklist-${slug}.pdf`;

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Length', pdf.length);
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Cache-Control', 'private, no-store');
  res.status(200).send(pdf);
});

export const adminList = asyncHandler(async (_req, res) => {
  const destinations = await listDestinationsForAdmin();
  res.json({ success: true, data: destinations });
});

export const adminCreate = asyncHandler(async (req, res) => {
  const destination = await createDestination({ data: req.body, adminId: req.user._id });
  res.status(201).json({ success: true, data: destination });
});

export const adminUpdate = asyncHandler(async (req, res) => {
  const destination = await updateDestination({
    id: req.params.id,
    data: req.body,
    adminId: req.user._id,
  });
  res.json({ success: true, data: destination });
});

export const adminDelete = asyncHandler(async (req, res) => {
  await deleteDestination(req.params.id);
  res.json({ success: true, data: { message: 'Destination checklist deleted.' } });
});
