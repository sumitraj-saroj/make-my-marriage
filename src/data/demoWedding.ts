export interface DemoWeddingEvent {
  name: string;
  date: string;
  fullDate: string;
  time: string;
  venue: string;
  theme: string;
}

export interface DemoTask {
  title: string;
  owner: string;
  priority: "High" | "Medium" | "Done";
  done: boolean;
}

export interface DemoGuest {
  name: string;
  maxGuests: number;
  invitedTo: string[];
  attendingCount: number;
  status: string;
  statusTone: "confirmed" | "pending";
}

export interface DemoExpenseCategory {
  category: string;
  entries: number;
  amountPaise: number;
}

export interface DemoWeddingData {
  coupleNames: string;
  groomName: string;
  brideName: string;
  weddingDate: string;
  weddingDateIso: string;
  timeZone: string;
  city: string;
  location: string;
  websiteSlug: string;
  familyMemberCount: number;
  events: DemoWeddingEvent[];
}

export const DEMO_COUPLE_NAMES = "Sumit & Princi";
export const DEMO_WEDDING_DATE = "14 February 2027";
export const DEMO_WEDDING_DATE_ISO = "2027-02-14";
export const DEMO_WEDDING_TIME_ZONE = "Asia/Kolkata";
export const DEMO_WEDDING_CITY = "Kalyan";
export const DEMO_WEDDING_LOCATION = "Kalyan, Maharashtra";
export const DEMO_FAMILY_MEMBER_COUNT = 5;

export const DEMO_WEDDING_EVENTS: DemoWeddingEvent[] = [
  {
    name: "Haldi",
    date: "13 Feb",
    fullDate: "13 Feb 2027",
    time: "10:00 AM",
    venue: "Courtyard Lawn, Kalyan",
    theme: "Mustard & Ivory",
  },
  {
    name: "Mehendi",
    date: "13 Feb",
    fullDate: "13 Feb 2027",
    time: "3:00 PM",
    venue: "Courtyard Lawn, Kalyan",
    theme: "Green & Gold",
  },
  {
    name: "Sangeet",
    date: "13 Feb",
    fullDate: "13 Feb 2027",
    time: "7:30 PM",
    venue: "Grand Imperial Hall, Kalyan",
    theme: "Indo-Western",
  },
  {
    name: "Cocktail",
    date: "14 Feb",
    fullDate: "14 Feb 2027",
    time: "5:30 PM",
    venue: "Grand Imperial Hall, Kalyan",
    theme: "Formal Evening",
  },
  {
    name: "Wedding",
    date: "14 Feb",
    fullDate: "14 Feb 2027",
    time: "8:00 PM",
    venue: "Heritage Mandap, Kalyan",
    theme: "Traditional Silk",
  },
  {
    name: "Reception",
    date: "15 Feb",
    fullDate: "15 Feb 2027",
    time: "7:30 PM",
    venue: "Grand Imperial Hall, Kalyan",
    theme: "Formal Evening",
  },
];

export const DEMO_FEATURED_TASKS: DemoTask[] = [
  { title: "Confirm Sangeet sound & DJ setlist", owner: "Rahul (Manager)", priority: "High", done: false },
  { title: "Finalize Haldi seating & canopy setup", owner: "Princi (Admin)", priority: "Medium", done: false },
  { title: "Send RSVP reminders to outstation guests", owner: "Sumit (Admin)", priority: "Done", done: true },
];

const DEMO_REMAINING_TASK_COUNTS = {
  completed: 31,
  incomplete: 14,
};

export const DEMO_TASK_STATS = {
  completed: DEMO_FEATURED_TASKS.filter((task) => task.done).length + DEMO_REMAINING_TASK_COUNTS.completed,
  total:
    DEMO_FEATURED_TASKS.length +
    DEMO_REMAINING_TASK_COUNTS.completed +
    DEMO_REMAINING_TASK_COUNTS.incomplete,
};

export const DEMO_FEATURED_GUESTS: DemoGuest[] = [
  {
    name: "Rajesh Sharma",
    maxGuests: 4,
    invitedTo: ["Cocktail", "Wedding", "Reception"],
    attendingCount: 3,
    status: "Attending (3)",
    statusTone: "confirmed",
  },
  {
    name: "Meera Kulkarni",
    maxGuests: 2,
    invitedTo: ["Wedding", "Reception"],
    attendingCount: 0,
    status: "Pending RSVP",
    statusTone: "pending",
  },
  {
    name: "Vikram & Anjali Desai",
    maxGuests: 5,
    invitedTo: ["Mehendi", "Haldi", "Sangeet", "Wedding", "Reception"],
    attendingCount: 5,
    status: "Attending (5)",
    statusTone: "confirmed",
  },
];

const DEMO_REMAINING_GUEST_COUNTS = {
  responded: 130,
  pending: 53,
  attendingPeople: 302,
};

export const DEMO_GUEST_STATS = {
  responded:
    DEMO_FEATURED_GUESTS.filter((guest) => guest.statusTone === "confirmed").length +
    DEMO_REMAINING_GUEST_COUNTS.responded,
  totalInvitations:
    DEMO_FEATURED_GUESTS.length +
    DEMO_REMAINING_GUEST_COUNTS.responded +
    DEMO_REMAINING_GUEST_COUNTS.pending,
  attendingPeople:
    DEMO_FEATURED_GUESTS.reduce((sum, guest) => sum + guest.attendingCount, 0) +
    DEMO_REMAINING_GUEST_COUNTS.attendingPeople,
};

export const DEMO_EXPENSE_CATEGORIES: DemoExpenseCategory[] = [
  { category: "Venue", entries: 2, amountPaise: 60000000 },
  { category: "Catering", entries: 3, amountPaise: 42000000 },
  { category: "Photography", entries: 1, amountPaise: 18000000 },
  { category: "Decoration", entries: 2, amountPaise: 4500000 },
];

export const DEMO_TOTAL_EXPENSES_PAISE = DEMO_EXPENSE_CATEGORIES.reduce(
  (sum, item) => sum + item.amountPaise,
  0
);

export const DEMO_WEDDING: DemoWeddingData = {
  coupleNames: DEMO_COUPLE_NAMES,
  groomName: "Sumit",
  brideName: "Princi",
  weddingDate: DEMO_WEDDING_DATE,
  weddingDateIso: DEMO_WEDDING_DATE_ISO,
  timeZone: DEMO_WEDDING_TIME_ZONE,
  city: DEMO_WEDDING_CITY,
  location: DEMO_WEDDING_LOCATION,
  websiteSlug: "sumit-princi-14022027",
  familyMemberCount: DEMO_FAMILY_MEMBER_COUNT,
  events: DEMO_WEDDING_EVENTS,
};
