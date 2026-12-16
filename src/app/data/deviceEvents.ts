/**
 * 设备事件的演示数据（设备详情 · 设备事件页签，Figma IOT Delivery 7447:28496 / 7447:28827 / 7173:14163）。
 *
 * 全部按「设备编号 + 时间桶」用固定种子生成，同一台设备、同一时间段每次生成的结果完全一致：
 *   · 业务事件（故障 / 警铃 / 模式变化 / 客户通知 / 服务需求 / 走修工单 / 保养工单）按小时桶生成，
 *     默认列表、Top3 统计、时间戳列表与时间线读的是同一份数据；
 *   · 运动记录（静止 / 运行）与呼叫记录只在时间线里出现，按 5 分钟桶生成。
 */

export type DeviceEventType = "fault" | "alarm" | "mode" | "customer" | "service" | "repair" | "maintenance";
export type TimelineRowType = "motion" | "call" | DeviceEventType;

export const EVENT_TYPES: DeviceEventType[] = ["fault", "alarm", "mode", "customer", "service", "repair", "maintenance"];
export const TIMELINE_ROWS: TimelineRowType[] = ["motion", "call", ...EVENT_TYPES];

export type DeviceEvent = {
  id: string;
  type: DeviceEventType;
  /** 事件代码；警铃、模式变化没有代码 */
  code: string | null;
  /** 描述；警铃没有描述 */
  description: string | null;
  time: number;
  /** 故障类与工单类有恢复状态，其余为 null（显示「-」） */
  status: "unrecovered" | "recovered" | null;
};

export type MotionSegment = { id: string; state: "static" | "running"; start: number; end: number; from: string; to?: string; fromLevel: number; toLevel?: number };
export type CallRecord = { id: string; time: number; kind: "hall" | "car"; floor: string };

const HOUR = 3600_000;
const MINUTE = 60_000;

function createRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const seedOf = (deviceId: string, bucket: number, salt: number) => {
  let value = 2166136261 ^ salt;
  for (const char of `${deviceId}:${bucket}`) value = Math.imul(value ^ char.charCodeAt(0), 16777619);
  return value >>> 0;
};

const FAULTS: [string, string][] = [
  ["10096", "厅门触点未打开"],
  ["15119", "运行过程中厅门触点断开"],
  ["00834", "安全回路断开"],
  ["48394", "平层误差过大"],
  ["20115", "门锁回路异常"],
  ["30027", "驱动器过热"],
];
const CUSTOMER: [string, string][] = [
  ["CN000007", "电梯停止运行"],
  ["CN000009", "电梯门打开异常"],
  ["CN000002", "电梯困人"],
  ["CN000003", "电梯异响"],
];
const SERVICE: [string, string][] = [
  ["SN000008", "楼层位置丢失"],
  ["SN000012", "电梯门打开异常"],
  ["SN000004", "轿厢照明故障"],
  ["SN000003", "按钮失灵"],
];
const REPAIR = ["厅门触点断开", "安全隐患", "门机异响", "钢丝绳磨损"];
const MAINTENANCE = ["半月保", "季度保", "半年保", "年度保"];
const MODES: [string, string][] = [
  ["检修模式", "普通模式"],
  ["普通模式", "检修模式"],
  ["普通模式", "消防模式"],
  ["消防模式", "普通模式"],
];

/** 各类型每小时出现的概率权重：模式变化、客户通知更频繁，工单较少。 */
const TYPE_WEIGHTS: [DeviceEventType, number][] = [
  ["fault", 3],
  ["alarm", 2],
  ["mode", 4],
  ["customer", 3],
  ["service", 2],
  ["repair", 1],
  ["maintenance", 1],
];
const TOTAL_WEIGHT = TYPE_WEIGHTS.reduce((sum, [, weight]) => sum + weight, 0);

function pickType(random: () => number): DeviceEventType {
  let roll = random() * TOTAL_WEIGHT;
  for (const [type, weight] of TYPE_WEIGHTS) {
    roll -= weight;
    if (roll < 0) return type;
  }
  return "mode";
}

function hourEvents(deviceId: string, hour: number): DeviceEvent[] {
  const random = createRandom(seedOf(deviceId, hour, 1));
  const count = 3 + Math.floor(random() * 7); // 3–9 条 / 小时，时间戳的一小时窗口里各类事件都有机会出现
  const events: DeviceEvent[] = [];
  for (let index = 0; index < count; index++) {
    const type = pickType(random);
    const time = hour * HOUR + Math.floor(random() * HOUR / 1000) * 1000;
    const pickOne = <T,>(items: T[]) => items[Math.floor(random() * items.length)];
    const recovered = random() < 0.6 ? "recovered" : "unrecovered";
    let code: string | null = null;
    let description: string | null = null;
    let status: DeviceEvent["status"] = null;
    switch (type) {
      case "fault": {
        const [faultCode, text] = pickOne(FAULTS);
        code = faultCode;
        description = text;
        status = recovered;
        break;
      }
      case "alarm":
        break;
      case "mode": {
        const [from, to] = pickOne(MODES);
        description = `${from}→${to}`;
        break;
      }
      case "customer": {
        const [customerCode, text] = pickOne(CUSTOMER);
        code = customerCode;
        description = text;
        status = random() < 0.5 ? recovered : null;
        break;
      }
      case "service": {
        const [serviceCode, text] = pickOne(SERVICE);
        code = serviceCode;
        description = text;
        status = random() < 0.5 ? recovered : null;
        break;
      }
      case "repair":
        code = String(58300000 + Math.floor(random() * 99999));
        description = pickOne(REPAIR);
        status = random() < 0.5 ? recovered : null;
        break;
      case "maintenance":
        code = String(94900000 + Math.floor(random() * 99999));
        description = pickOne(MAINTENANCE);
        break;
    }
    events.push({ id: `${deviceId}-${hour}-${index}`, type, code, description, time, status });
  }
  return events;
}

// ---------------------------------------------------------------------------
// 演示设备 38294129：最新一条事件前后 ±30 秒内密集分布 7 类事件，时间线第一屏色块丰富
// ---------------------------------------------------------------------------

export const RICH_EVENTS_DEVICE_ID = "38294129";

/**
 * 每类事件在簇内的时间偏移（秒，相对锚点事件），分散在 ±45 秒内，同一行相邻色块相隔很远、不重叠；
 * 锚点之后的事件都晚于页签的「现在」+1 秒（列表查询的右边界），所以锚点（偏移 0 的故障 15119）就是事件列表第一条（最近的锚点后事件是 +11 秒）。
 */
const RICH_CLUSTER: [DeviceEventType, number[]][] = [
  // 每行 1–2 块、彼此错开，铺满第一屏左右两侧（1440 宽约 ±30 秒），再往外各有几块翻看时可见
  ["fault", [-34, 0, 38]],
  ["alarm", [-18, 24]],
  ["mode", [-41, 11]],
  ["customer", [-7, 33]],
  ["service", [-27, 17]],
  ["repair", [-13, 45]],
  ["maintenance", [-38, 28]],
];
/** 簇外再在锚点前后 25 分钟内散落一些，左右翻看时也有内容 */
const RICH_SCATTER_PER_TYPE = 4;

/** 锚点 = 页签「现在」往前 1 秒：每次打开设备事件页签都重新以当下为准，锚点之后的簇内事件都在「现在」之后。 */
const richAnchorTime = (now: number) => now - 1000;

function richEvent(type: DeviceEventType, time: number, id: string, random: () => number): DeviceEvent {
  const pickOne = <T,>(items: T[]) => items[Math.floor(random() * items.length)];
  const recovered = random() < 0.6 ? "recovered" : "unrecovered";
  switch (type) {
    case "fault": {
      const [code, description] = pickOne(FAULTS);
      return { id, type, code, description, time, status: recovered };
    }
    case "alarm":
      return { id, type, code: null, description: null, time, status: null };
    case "mode": {
      const [from, to] = pickOne(MODES);
      return { id, type, code: null, description: `${from}→${to}`, time, status: null };
    }
    case "customer": {
      const [code, description] = pickOne(CUSTOMER);
      return { id, type, code, description, time, status: recovered };
    }
    case "service": {
      const [code, description] = pickOne(SERVICE);
      return { id, type, code, description, time, status: recovered };
    }
    case "repair":
      return { id, type, code: String(58300000 + Math.floor(random() * 99999)), description: pickOne(REPAIR), time, status: recovered };
    case "maintenance":
      return { id, type, code: String(94900000 + Math.floor(random() * 99999)), description: pickOne(MAINTENANCE), time, status: null };
  }
}

function richEvents(now: number): DeviceEvent[] {
  const anchor = richAnchorTime(now);
  const random = createRandom(seedOf(RICH_EVENTS_DEVICE_ID, 0, 7));
  const events: DeviceEvent[] = [];
  for (const [type, offsets] of RICH_CLUSTER) {
    offsets.forEach((offset, index) => events.push(richEvent(type, anchor + offset * 1000, `${RICH_EVENTS_DEVICE_ID}-rich-${type}-${index}`, random)));
    for (let index = 0; index < RICH_SCATTER_PER_TYPE; index++) {
      // 散落在锚点之前 1–25 分钟（之后的同理放在「现在」之后，不会抢列表第一条）
      const minutes = 1 + random() * 24;
      const time = anchor + Math.round((index % 2 === 0 ? -minutes : minutes) * 60) * 1000;
      events.push(richEvent(type, time, `${RICH_EVENTS_DEVICE_ID}-scatter-${type}-${index}`, random));
    }
  }
  // 锚点固定为故障 15119（列表第一条）
  const head = events.find((event) => event.id === `${RICH_EVENTS_DEVICE_ID}-rich-fault-1`);
  if (head) {
    head.code = "15119";
    head.description = "运行过程中厅门触点断开";
    head.status = "unrecovered";
  }
  return events;
}

/**
 * [start, end) 内的业务事件，按时间倒序（最新在前）。
 * now：页签挂载时的「现在」，只有演示设备 38294129 用它确定密集事件簇的位置（列表与时间线要传同一个值）。
 */
export function getDeviceEvents(deviceId: string, start: number, end: number, now = Math.floor(Date.now() / 1000) * 1000): DeviceEvent[] {
  const result: DeviceEvent[] = [];
  if (deviceId === RICH_EVENTS_DEVICE_ID) {
    // 常规按小时生成的事件里，锚点前 1 分钟之后的去掉，保证锚点是列表第一条、簇内不和随机事件叠在一起
    const anchor = richAnchorTime(now);
    for (const event of richEvents(now)) if (event.time >= start && event.time < end) result.push(event);
    for (let hour = Math.floor(start / HOUR); hour * HOUR < end; hour++) {
      for (const event of hourEvents(deviceId, hour)) {
        if (event.time >= start && event.time < end && event.time < anchor - 60_000) result.push(event);
      }
    }
    return result.sort((a, b) => b.time - a.time);
  }
  for (let hour = Math.floor(start / HOUR); hour * HOUR < end; hour++) {
    for (const event of hourEvents(deviceId, hour)) {
      if (event.time >= start && event.time < end) result.push(event);
    }
  }
  return result.sort((a, b) => b.time - a.time);
}

// ---------------------------------------------------------------------------
// 时间线专用：运动记录 + 呼叫记录（5 分钟桶）
// ---------------------------------------------------------------------------

const FLOORS = ["B1", "1F", "2F", "3F", "4F", "5F", "6F", "7F", "8F", "9F", "10F", "11F", "12F"];
const BUCKET = 5 * MINUTE;

function bucketMotion(deviceId: string, bucket: number): { segments: MotionSegment[]; calls: CallRecord[] } {
  const random = createRandom(seedOf(deviceId, bucket, 2));
  // 每个桶从一个确定的楼层开始，避免跨桶时楼层跳变太突兀也无所谓：演示里按桶独立
  let level = Math.floor(random() * FLOORS.length);
  let cursor = bucket * BUCKET;
  const end = cursor + BUCKET;
  const segments: MotionSegment[] = [];
  const calls: CallRecord[] = [];
  let running = random() < 0.5;
  let index = 0;
  // 演示设备 38294129：呼梯更密（每次运行前都有呼梯，静止较长时中途再来一次轿内呼梯），呼叫记录行也有色块
  const rich = deviceId === RICH_EVENTS_DEVICE_ID;
  while (cursor < end) {
    const duration = (running ? 8 + Math.floor(random() * 18) : 6 + Math.floor(random() * 40)) * 1000;
    const segmentEnd = Math.min(end, cursor + duration);
    if (running) {
      let target = Math.floor(random() * FLOORS.length);
      if (target === level) target = (level + 3) % FLOORS.length;
      segments.push({ id: `${deviceId}-m${bucket}-${index}`, state: "running", start: cursor, end: segmentEnd, from: FLOORS[level], to: FLOORS[target], fromLevel: level, toLevel: target });
      // 运行前多半有一次呼梯
      if (rich || random() < 0.45) calls.push({ id: `${deviceId}-c${bucket}-${index}`, time: Math.max(bucket * BUCKET, cursor - 4000), kind: random() < 0.5 ? "hall" : "car", floor: FLOORS[target] });
      level = target;
    } else {
      segments.push({ id: `${deviceId}-m${bucket}-${index}`, state: "static", start: cursor, end: segmentEnd, from: FLOORS[level], fromLevel: level });
      if (rich && segmentEnd - cursor >= 20_000) calls.push({ id: `${deviceId}-cs${bucket}-${index}`, time: cursor + Math.floor((segmentEnd - cursor) / 2 / 1000) * 1000, kind: "car", floor: FLOORS[Math.floor(random() * FLOORS.length)] });
    }
    cursor = segmentEnd;
    running = !running;
    index++;
  }
  return { segments, calls };
}

export function getTimelineRecords(deviceId: string, start: number, end: number) {
  const segments: MotionSegment[] = [];
  const calls: CallRecord[] = [];
  for (let bucket = Math.floor(start / BUCKET); bucket * BUCKET < end; bucket++) {
    const part = bucketMotion(deviceId, bucket);
    segments.push(...part.segments.filter((segment) => segment.end > start && segment.start < end));
    calls.push(...part.calls.filter((call) => call.time >= start && call.time < end));
  }
  return { segments, calls };
}

// ---------------------------------------------------------------------------

export function topThree(events: DeviceEvent[], type: DeviceEventType, key: "code" | "description") {
  const counts = new Map<string, number>();
  for (const event of events) {
    if (event.type !== type) continue;
    const value = event[key];
    if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
}

export const TIME = { HOUR, MINUTE };
