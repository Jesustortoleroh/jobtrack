import { Router, type Request } from 'express';
import { requireAuth } from '../auth.ts';
import { getDatabase } from '../database/index.ts';
import CustomError from '../errors/CustomError.ts';

const router: Router = Router();

function userId(req: Request): string {
  const id = req.auth?.user.id;
  if (!id) throw new CustomError({ message: 'Unauthorized', statusCode: 401, code: 'ERR_AUTH' });
  return id;
}

router.use(requireAuth);

router.get('/summary', async (req, res, next) => {
  try {
    const db = getDatabase();
    const id = userId(req);
    const now = new Date();
    const [applications, upcomingEvents, overdueActions] = await Promise.all([
      db.collection('applications').find({ userId: id }).toArray(),
      db
        .collection('events')
        .find({ userId: id, startsAt: { $gte: now } })
        .sort({ startsAt: 1 })
        .limit(10)
        .toArray(),
      db
        .collection('applications')
        .find({ userId: id, nextActionAt: { $lt: now } })
        .sort({ nextActionAt: 1 })
        .limit(10)
        .toArray(),
    ]);
    const counts: Record<string, number> = {
      wishlist: 0,
      applied: 0,
      interviewing: 0,
      offer: 0,
      closed: 0,
    };
    for (const application of applications) {
      if (typeof application.status === 'string' && application.status in counts)
        counts[application.status] = (counts[application.status] ?? 0) + 1;
    }
    res.json({
      data: {
        activeCount:
          (counts.wishlist ?? 0) +
          (counts.applied ?? 0) +
          (counts.interviewing ?? 0) +
          (counts.offer ?? 0),
        countsByStatus: counts,
        upcomingEvents,
        overdueActions,
      },
    });
  } catch (error) {
    next(error);
  }
});

router.get('/analytics', async (req, res, next) => {
  try {
    const db = getDatabase();
    const id = userId(req);
    const applications = await db.collection('applications').find({ userId: id }).toArray();
    const counts: Record<string, number> = {
      wishlist: 0,
      applied: 0,
      interviewing: 0,
      offer: 0,
      closed: 0,
    };
    for (const application of applications) {
      if (typeof application.status === 'string' && application.status in counts)
        counts[application.status] = (counts[application.status] ?? 0) + 1;
    }
    const total = applications.length;
    res.json({
      data: {
        total,
        countsByStatus: counts,
        responseRate: total
          ? Number(((((counts.interviewing ?? 0) + (counts.offer ?? 0)) / total) * 100).toFixed(1))
          : 0,
        interviewRate: total ? Number((((counts.interviewing ?? 0) / total) * 100).toFixed(1)) : 0,
        offerRate: total ? Number((((counts.offer ?? 0) / total) * 100).toFixed(1)) : 0,
        trend: [],
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;
