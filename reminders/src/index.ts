import { runReminders, type ReminderRunnerEnv } from "../../lib/run-reminders";
import { clockTime } from "../../lib/clock";

export default {
  scheduled(controller: ScheduledController, env: ReminderRunnerEnv, _context: ExecutionContext) {
    return runReminders(env, new Date(clockTime(env, controller.scheduledTime)));
  },
};
