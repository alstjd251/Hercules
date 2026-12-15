// server/src/controllers/run.controller.js
import {
  saveRunState,
  getRunById,
  listClearRecords,
} from '../services/run.service.js';

export async function postRunState(req, res, next) {
  try {
    const result = await saveRunState(req.body);
    res.status(200).json(result);
  } catch (err) {
    if (err.message === 'INVALID_RUN_STATE') {
      return res.status(400).json({ message: '유효한 runState 객체가 필요합니다.' });
    }
    next(err);
  }
}

export async function getRun(req, res, next) {
  try {
    const runId = Number(req.params.id);
    if (!Number.isInteger(runId) || runId <= 0) {
      return res.status(400).json({ message: '잘못된 런 ID입니다.' });
    }
    const run = await getRunById(runId);
    res.status(200).json({ run });
  } catch (err) {
    next(err);
  }
}

export async function getClearRecords(req, res, next) {
  try {
    const records = await listClearRecords(req.query.limit);
    res.status(200).json({ records });
  } catch (err) {
    next(err);
  }
}