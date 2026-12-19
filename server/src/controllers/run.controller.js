// server/src/controllers/run.controller.js
import {
  listRunsByUser,
  saveRunState,
  getRunById,
  listClearRecords,
} from '../services/run.service.js';

export async function listRuns(req, res, next) {
  try {
    const runs = await listRunsByUser(req.userId, req.query.limit);
    res.status(200).json({ runs });
  } catch (err) {
    next(err);
  }
}

export async function postRunState(req, res, next) {
  try {
    const result = await saveRunState(req.body, req.userId);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function getRun(req, res, next) {
  try {
    const run = await getRunById(req.params.id, req.userId);
    res.status(200).json({ run });
  } catch (err) {
    next(err);
  }
}

export async function getClearRecords(req, res, next) {
  try {
    const mine = req.query.mine === '1';
    const records = await listClearRecords({
      limit: req.query.limit,
      userId: mine ? req.userId : null,
    });
    res.status(200).json({ records });
  } catch (err) {
    next(err);
  }
}