import multer from 'multer';
import ApiError from '../utils/ApiError.js';

export function notFoundHandler(_req, _res, next) {
  next(new ApiError(404, 'Route not found.'));
}

export function errorHandler(error, _req, res, next) {
  if (res.headersSent) {
    next(error);
    return;
  }

  let statusCode = error.statusCode || 500;
  let message = error.message || 'Something went wrong.';
  let details = error.details;

  if (error instanceof multer.MulterError) {
    statusCode = 400;
    if (error.code === 'LIMIT_FILE_SIZE') {
      message = 'File is too large. The maximum size is 5 MB.';
    } else if (error.code === 'LIMIT_UNEXPECTED_FILE') {
      message = 'Unexpected file field. Upload one file in the "file" field.';
    } else if (error.code === 'LIMIT_FILE_COUNT') {
      message = 'Upload one file only.';
    } else {
      message = `Upload error: ${error.message}`;
    }
  } else if (error.type === 'entity.too.large') {
    statusCode = 413;
    message = 'Request body is too large.';
  } else if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
    statusCode = 400;
    message = 'Request body is not valid JSON.';
  } else if (error.name === 'ValidationError' && error.errors) {
    statusCode = 400;
    message = 'Validation failed.';
    details = Object.values(error.errors).map((item) => ({
      field: item.path,
      message: item.message,
    }));
  } else if (error.name === 'CastError') {
    statusCode = 400;
    message = 'The request contains an invalid value.';
  } else if (error.code === 11000) {
    statusCode = 409;
    const field = Object.keys(error.keyPattern || error.keyValue || {})[0] || 'value';
    if (field === 'email') message = 'An account with this email already exists.';
    else if (field === 'countryKey') message = 'A checklist for this country already exists.';
    else message = 'A record with this value already exists.';
  } else if (!error.isOperational) {
    statusCode = 500;
    message = 'Something went wrong on the server.';
    console.error('[server error]', error);
  }

  const payload = { success: false, message };
  if (details) payload.errors = details;
  res.status(statusCode).json(payload);
}
