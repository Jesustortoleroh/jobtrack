import { Router, type Request } from 'express';
import { type Document, type ObjectId } from 'mongodb';
import { requireAuth } from '../auth.ts';
import { getDatabase } from '../database/index.ts';
import CustomError from '../errors/CustomError.ts';

type DashboardApplication = Document & {
  userId: string;
  status?: string;
  nextActionAt?: Date | null;
};

type DashboardActivity = Document & {
  userId: string;
  applicationId?: ObjectId | string | null;
  createdAt: Date;
};

type DashboardEvent = DashboardActivity & {
  startsAt: Date;
};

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
    const [applications, upcomingEvents, overdueActions, recentNotes, recentEvents] =
      await Promise.all([
        db.collection<DashboardApplication>('applications').find({ userId: id }).toArray(),
        db
          .collection<DashboardEvent>('events')
          .find({ userId: id, startsAt: { $gte: now } })
          .sort({ startsAt: 1 })
          .limit(10)
          .toArray(),
        db
          .collection<DashboardApplication>('applications')
          .find({ userId: id, nextActionAt: { $lt: now } })
          .sort({ nextActionAt: 1 })
          .limit(10)
          .toArray(),
        db
          .collection<DashboardActivity>('notes')
          .find({ userId: id })
          .sort({ createdAt: -1 })
          .limit(8)
          .toArray(),
        db
          .collection<DashboardEvent>('events')
          .find({ userId: id })
          .sort({ createdAt: -1 })
          .limit(8)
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
    const applicationById = new Map<string, (typeof applications)[number]>();
    for (const application of applications) {
      applicationById.set(String(application._id), application);
    }
    const recentActivity = [
      ...recentNotes.map((note) => ({
        type: 'note',
        createdAt: note.createdAt,
        application: applicationById.get(String(note.applicationId)) ?? null,
        data: note,
      })),
      ...recentEvents.map((event) => ({
        type: 'event',
        createdAt: event.createdAt,
        application: applicationById.get(String(event.applicationId)) ?? null,
        data: event,
      })),
    ]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, 8);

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
        recentActivity,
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
    const applications = await db
      .collection<DashboardApplication>('applications')
      .find({ userId: id })
      .toArray();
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
