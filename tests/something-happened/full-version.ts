import { SWITCHES } from "../../features/something-happened/switches";

/** Import this first to test the full version, with everything the opening version leaves out switched on. */
Object.assign(SWITCHES, { keep: true, people: true, dates: true });
