import { runReminders, type ReminderRunnerEnv } from "../../lib/run-reminders";

export default {
  scheduled(controller: ScheduledController, env: ReminderRunnerEnv, _context: ExecutionContext) {
    return runReminders(env, new Date(controller.scheduledTime));
  },
};
