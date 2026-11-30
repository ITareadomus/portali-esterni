export type HealthResponse = {
  status: "ok";
};

export type AuthUser = {
  id: string;
  email: string;
};

export type AuthLoginResponse = {
  ok: true;
  user: AuthUser;
};

export type AuthMeResponse = {
  authenticated: boolean;
  user: AuthUser | null;
};

export type AuthLogoutResponse = {
  ok: true;
};

export type CustomerAuthUser = {
  id: number;
  email: string;
  name: string | null;
  nameFrontend: string | null;
  tenantId: number;
};

export const CUSTOMER_SESSION_COOKIE_NAME = "adam_customer_session";

export type CustomerAuthLoginRequest = {
  email: string;
  password: string;
  remember?: boolean;
};

export type CustomerAuthLoginResponse = {
  ok: true;
  user: CustomerAuthUser;
};

export type CustomerAuthMeResponse = {
  authenticated: true;
  user: CustomerAuthUser;
};

export type CustomerAuthLogoutResponse = {
  ok: true;
};

export type EmployeeAuthUser = {
  id: number;
  email: string;
  name: string | null;
  lastname: string | null;
  tenantId: number;
};

export const EMPLOYEE_SESSION_COOKIE_NAME = "adam_employee_session";

export type EmployeeAuthLoginRequest = {
  email: string;
  password: string;
  remember?: boolean;
};

export type EmployeeAuthLoginResponse = {
  ok: true;
  user: EmployeeAuthUser;
};

export type EmployeeAuthMeResponse = {
  authenticated: true;
  user: EmployeeAuthUser;
};

export type EmployeeAuthLogoutResponse = {
  ok: true;
};

export type EmployeeReportActivity = {
  id: number;
  checkout: string;
  checkoutTime: string | null;
  aptCode: string;
  structureName: string;
  operationName: string | null;
  hasReport: boolean;
};

export type EmployeeReportActivitiesResponse = {
  date: string;
  activities: EmployeeReportActivity[];
};

export type EmployeeReportSupply = {
  id: number;
  name: string;
  clean: number | null;
  dirty: number | null;
  brand: string | null;
  quantity: number | null;
  number: number | null;
  text: string | null;
};

export type EmployeeReportCollaboration = {
  userId: number;
  name: string;
  startAt: string;
  stopAt: string;
  pause: string;
};

export type EmployeeReportCollaborator = {
  id: number;
  name: string;
};

export type EmployeeReportDetail = {
  housekeepingId: number;
  checkout: string;
  checkoutTime: string | null;
  aptCode: string;
  structureName: string;
  operationName: string | null;
  reportId: number | null;
  startAt: string;
  stopAt: string;
  pause: string;
  duration: string;
  durationMinutes: number;
  note: string;
  supplies: EmployeeReportSupply[];
  collaborations: EmployeeReportCollaboration[];
};

export type EmployeeReportSaveRequest = {
  startAt: string;
  stopAt: string;
  pause: string;
  note: string;
  supplies: EmployeeReportSupply[];
  collaborations: Array<Pick<EmployeeReportCollaboration, "userId" | "startAt" | "stopAt" | "pause">>;
};

export type EmployeeReportSaveResponse = {
  ok: true;
  reportId: number;
  duration: string;
  durationMinutes: number;
};

export type CustomerActivityOrderBy =
  | "id"
  | "checkout"
  | "checkoutTime"
  | "checkin"
  | "checkinTime"
  | "cleaned"
  | "closed"
  | "sequence"
  | "todayStatusNameFrontend"
  | "updatedAt";

export type CustomerActivityOrderDirection = "asc" | "desc";

export type CustomerTodayActivitiesRequest = {
  includeNoShow?: boolean;
  languageId: number;
  orderBy: CustomerActivityOrderBy;
  orderDirection: CustomerActivityOrderDirection;
};

export type CustomerCalendarActivitiesRequest = {
  includeNoShow?: boolean;
  languageId: number;
  startDate: string;
  endDate: string;
  orderBy: CustomerActivityOrderBy;
  orderDirection: CustomerActivityOrderDirection;
};

export type CustomerTodayActivity = {
  id: number;
  referenceId: string | null;
  structureId: number;
  operationId: number | null;
  activityId: number | null;
  checkout: string | null;
  checkoutTime: string | null;
  checkoutPax: number;
  checkin: string | null;
  checkinTime: string | null;
  checkinPax: number;
  noShow: number;
  deletedAtClient: string | null;
  cleanedByUs: number | null;
  startwork: number | null;
  startworkAt: string | null;
  startreport: number | null;
  startreportAt: string | null;
  cleaned: number | null;
  closed: number | null;
  deleted: number | null;
  sequence: number | null;
  updatedAt: string | null;
  deletedAt: string | null;
  taskStatus: number;
  structure: {
    id: number;
    customerId: number;
    aptCode: string;
    logisticCode: number | null;
    name: string;
    nameFrontend: string | null;
    address1: string | null;
    city: string | null;
    postcode: string | null;
    alertKeys: number | null;
    structureKeys: string | null;
    customer: {
      id: number;
      name: string | null;
      nameFrontend: string | null;
      color: string | null;
    };
    state: {
      isoCode: string | null;
    } | null;
  };
  operation: {
    id: number | null;
    name: string | null;
  };
  activity: {
    id: number | null;
    name: string | null;
  };
  assignedUser: {
    id: number;
    name: string | null;
    lastname: string | null;
  } | null;
};

export type CustomerTodayActivitiesResponse = {
  date: {
    ymd: string;
  };
  activities: CustomerTodayActivity[];
};

export type CustomerCalendarActivitiesResponse = {
  range: {
    startDate: string;
    endDate: string;
  };
  activities: CustomerTodayActivity[];
};

export type PlatformContextResponse = {
  user: {
    id: string;
    email: string;
    name: string;
    role: "admin";
  };
  platform: {
    role: "admin";
    tenantBound: false;
  };
};

export const DRIVER_SESSION_COOKIE_NAME = "adam_driver_session";

export type DriverAuthVehicle = {
  id: number | null;
  code: string | null;
  name: string | null;
  pmsCode: string | null;
};

export type DriverAuthUser = {
  id: number;
  name: string | null;
  lastname: string | null;
  vehicle: DriverAuthVehicle | null;
};

export type DriverAuthLoginRequest = {
  /** Van code (ADP01/ADP02/ADP03) or legacy driver email. */
  code?: string;
  email?: string;
  password: string;
  remember?: boolean;
};

export type DriverAuthLoginResponse = {
  ok: true;
  user: DriverAuthUser;
};

export type DriverAuthMeResponse = {
  authenticated: true;
  user: DriverAuthUser;
};

export type DriverAuthLogoutResponse = {
  ok: true;
};

export type DriverAccessKey = {
  name: string;
  type: string | null;
};

export type DriverAccessBundle = {
  id: number | null;
  number: string | null;
  label: string | null;
  type: string | null;
  keys: DriverAccessKey[];
};

export type DriverTimelineStop = {
  id: number;
  sequence: number | null;
  startTime: string | null;
  endTime: string | null;
  address: string | null;
  customerName: string | null;
  logisticCode: number | null;
  logisticsTaskKind: string | null;
  straordinaria: boolean;
  premium: boolean;
  customerNote: string | null;
  cleanerAlias: string | null;
  cleanerSequence: number | null;
  cleanerMobile: string | null;
  cleanerStartTime: string | null;
  cleanerEndTime: string | null;
  singleSofabeds: number | null;
  doubleSofabeds: number | null;
  accessBundles: DriverAccessBundle[];
  /** Plain access notes from app_structures.access_info (newlines rendered as <br> on the client). */
  accessInfo: string | null;
  /** Full URLs for structure attachment videos under /uploads/adam/strutture/{folder}/. */
  accessAttachmentUrls: string[];
  lat: number | null;
  lng: number | null;
  travelTime: number | null;
  checkinDate: string | null;
  checkoutDate: string | null;
  checkinTime: string | null;
  checkoutTime: string | null;
  taskId: number | null;
  isStarted: boolean;
  isPaused: boolean;
  isFinished: boolean;
  realStart: string | null;
  realEnd: string | null;
};

export type DriverTodayRouteRequest = {
  date?: string;
};

export type DriverFinishStopRequest = {
  timelineId: number;
};

export type DriverStopStatusResponse = {
  ok: true;
  timelineId: number;
  taskId: number;
  isStarted: boolean;
  isPaused: boolean;
  isFinished: boolean;
  realStart: string | null;
  realEnd: string | null;
};

/** @deprecated Use DriverStopStatusResponse */
export type DriverFinishStopResponse = DriverStopStatusResponse;

export type DriverTodayRouteResponse = {
  date: {
    ymd: string;
  };
  driver: {
    id: number;
    name: string | null;
    lastname: string | null;
    startTime: string | null;
    endTime: string | null;
    available: boolean | null;
    selected: boolean;
    vehicle: {
      id: number | null;
      name: string | null;
      pmsCode: string | null;
      taskId: number | null;
    } | null;
  };
  stops: DriverTimelineStop[];
};
