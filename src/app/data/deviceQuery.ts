import type { AppEdition } from "./accounts";
import {
  buildTenantLookup,
  GROUP_DEMO_SPECS,
  getOverviewDataset,
  matchesDeviceFilters,
  type DeviceFilters,
  type OverviewDevice,
  type OverviewProject,
} from "./deviceOverview";
import { getRegisteredCloudSerial, getRegisteredSml } from "./smlRegistrationStore";
import { CLOUD_MODULES_310_SML, CONNECTION_310_REGISTRATION_DATA, DEMO_SML_SERIAL, LCE_SML_REGISTERED_EQUIPMENT_NUMBER, createCloudModules, type CloudModule } from "./deviceRegistration";
import type { SmlRegistration } from "../components/mobile/Mobile310RegistrationFlow";

/**
 * 设备查询的演示数据：直接复用设备总览的设备清单（同一平台两处数字一致），
 * 再按设备编号派生卡片需要的展示字段（注册来源、信号、模块等），结果稳定可复现。
 */

/** 物联卡信号档位，对应 Figma 物联卡状态标签（5813:33542）的 status 轴；none 显示「--（无信号）」。 */
export type SignalLevel = "strong" | "medium" | "weak" | "none";
/** 运营商，对应同一组件的 Type 轴（移动 / 联通）；未装卡时 sim 为 null（Type=无卡）。 */
export type Carrier = "mobile" | "unicom";
/** 注册来源，对应 Figma 注册来源标签（8601:28788）：Property 1 = AWS / IOT（文案 IESS）。 */
export type RegistrationSource = "IESS" | "AWS";

export type DeviceModule = {
  /** 主模块：310 / 320 / 330；子模块：Nexus-D / Nexus-M */
  name: string;
  kind: "main" | "nexus";
  online: boolean;
  serial: string;
  type: string;
  /** 主模块为「已注册」，Nexus 子模块为「已配置」 */
  state: "registered" | "configured";
  version: string;
};

export type QueryDevice = OverviewDevice & {
  project?: OverviewProject;
  /** 所属租户（仅仟帆有租户维度） */
  tenant?: string;
  /** 设备形态，对应项目面板 5532:18192 的 property1：直梯 / 扶梯 / 步道梯（自动人行道） */
  equipment: "elevator" | "escalator" | "walkway";
  /** 保养合同产品名，合同有效时显示为「有效 (KONE Care Plus)」 */
  contractPlan: string | null;
  /** 设备状态：正常 / 已禁用 / 已删除（仟帆卡片标签区展示后两者） */
  accountState: "active" | "disabled" | "deleted";
  /** 24/7 服务 */
  service247: boolean;
  /** 注册来源；未注册的设备没有 */
  source: RegistrationSource | null;
  /** 物联卡；null 表示未安装。dbm 为 null 表示无信号（显示「--」） */
  sim: { carrier: Carrier; level: SignalLevel; dbm: number | null } | null;
  modules: DeviceModule[];
  // 组梯字段 group 定义在 OverviewDevice 上（设备筛选也要用）
};

/**
 * 按设备编号 + 盐值派生一个互相独立的伪随机整数。
 * 直接用 id 取模的话，相邻编号的各字段会同步变化（例如 IESS 永远配同一档信号），变体就不够散。
 */
function pick(id: string, salt: number, modulo: number) {
  let value = 2166136261 ^ salt;
  for (const char of id) value = Math.imul(value ^ char.charCodeAt(0), 16777619);
  value ^= value >>> 13;
  value = Math.imul(value, 0x5bd1e995);
  value ^= value >>> 15;
  return (value >>> 0) % modulo;
}

const DBM_RANGE: Record<Exclude<SignalLevel, "none">, [number, number]> = {
  strong: [-50, -64],
  medium: [-65, -79],
  weak: [-80, -100],
};

const MAIN_VERSIONS = ["1.5.0d", "1.4.2b", "1.6.1a", "2.0.1d"];
const NEXUS_VERSIONS = ["SN2.00.08", "SN2.00.06", "SN1.00.07"];
const CONTRACT_PLANS = ["KONE Care Plus", "KONE Care", "KONE Care Premium", "KONE Care Basic"];

function toQueryDevice(device: OverviewDevice, project?: OverviewProject): QueryDevice {
  const id = device.id;
  const registered = device.status !== "unregistered";
  const deviceOnline = device.status === "online";
  // 注册来源：IESS 与 AWS 大致对半
  const source: RegistrationSource | null = registered ? (pick(id, 1, 2) === 0 ? "IESS" : "AWS") : null;

  // 物联卡：约 1/6 未安装；运营商移动 : 联通 ≈ 3 : 2；信号四档都有，离线设备更容易是弱信号 / 无信号
  let sim: QueryDevice["sim"] = null;
  if (registered && pick(id, 2, 6) !== 0) {
    const carrier: Carrier = pick(id, 3, 5) < 3 ? "mobile" : "unicom";
    const levels: SignalLevel[] = deviceOnline ? ["strong", "strong", "medium", "medium", "medium", "weak"] : ["medium", "weak", "weak", "none", "none"];
    const level = levels[pick(id, 4, levels.length)];
    const dbm = level === "none" ? null : (() => {
      const [high, low] = DBM_RANGE[level];
      return high - pick(id, 5, high - low + 1);
    })();
    sim = { carrier, level, dbm };
  }

  // 模块：主模块 310 / 320 / 330 各若干；IESS 设备带 Nexus 子模块（门机 + 机房 / 只有门机 / 只有机房）
  const mainType = ["310", "320", "330"][pick(id, 6, 3)];
  const nexusSets: ("D" | "M")[][] = [["D", "M"], ["D", "M"], ["D"], ["M"]];
  const nexus = source === "IESS" ? nexusSets[pick(id, 7, nexusSets.length)] : [];
  // 在线设备里偶有某个子模块单独离线，让状态列出现「在线 / 离线」混排
  const nexusOffline = deviceOnline && pick(id, 8, 5) === 0 ? nexus[nexus.length - 1] : null;
  const serialTail = (salt: number) => String(pick(id, salt, 1000000)).padStart(6, "0");

  const modules: DeviceModule[] = registered
    ? [
        {
          name: mainType,
          kind: "main",
          online: deviceOnline,
          serial: `KM52152006G02.100ALZ262${serialTail(9)}`,
          type: `KONE Connection ${mainType}`,
          state: "registered",
          version: MAIN_VERSIONS[pick(id, 10, MAIN_VERSIONS.length)],
        },
        ...nexus.map<DeviceModule>((code) => ({
          name: `Nexus-${code}`,
          kind: "nexus",
          online: deviceOnline && code !== nexusOffline,
          serial: `KM52268921G2${code === "D" ? 3 : 4}.100ALX202${serialTail(code === "D" ? 11 : 12)}`,
          type: code === "D" ? "Nexus-Door" : "Nexus-Machine",
          state: "configured",
          version: NEXUS_VERSIONS[pick(id, code === "D" ? 13 : 14, NEXUS_VERSIONS.length)],
        })),
      ]
    : [];

  return {
    ...device,
    project,
    // 扶梯类设备里约 1/3 是自动人行道
    equipment: device.kind === "elevator" ? "elevator" : pick(id, 16, 3) === 0 ? "walkway" : "escalator",
    contractPlan: device.contractValid ? CONTRACT_PLANS[pick(id, 17, CONTRACT_PLANS.length)] : null,
    service247: pick(id, 15, 4) !== 0,
    // 演示数据：约 5% 已禁用、4% 已删除，其余正常
    accountState: (() => {
      const roll = pick(id, 18, 100);
      return roll < 5 ? "disabled" : roll < 9 ? "deleted" : "active";
    })(),
    source,
    sim,
    modules,
  };
}

/**
 * 设备详情 · 实时数据按控制器类型区分：NKE 设备有传感器数据，非 NKE 设备没有传感器、实时数据为固定 8 项。
 * NKE 设备并不都装齐轿门 A / B 和机房传感器：按设备编号稳定地分到四种组合之一（约 2/5 全装，其余三种各约 1/5）。
 */
export type NkeSensorLayout = { doors: 1 | 2; machine: boolean };
export const isNkeDevice = (device: Pick<QueryDevice, "controller">) => device.controller === "NKE";
const NKE_SENSOR_LAYOUTS: NkeSensorLayout[] = [
  { doors: 2, machine: true },
  { doors: 2, machine: true },
  { doors: 1, machine: true },
  { doors: 1, machine: false },
  { doors: 2, machine: false },
];
/**
 * 激光平层传感器：只有少数 NKE 设备加装，运行数据里才有「原始偏差 / 运行测量 / 实际精度」。
 * 演示用 2 台（通力）：30358922 上海未来医院DT3、30359144 北京天街花园DT12。
 */
const LASER_LEVELING_DEVICE_IDS = new Set(["30358922", "30359144"]);
export const hasLaserLeveling = (device: Pick<QueryDevice, "id" | "controller">) => isNkeDevice(device) && LASER_LEVELING_DEVICE_IDS.has(device.id);
export const getNkeSensorLayout = (device: Pick<QueryDevice, "id">): NkeSensorLayout => NKE_SENSOR_LAYOUTS[pick(device.id, 19, NKE_SENSOR_LAYOUTS.length)];
/**
 * 设备注册与设备查询打通：设备注册里的 31031001（LCE 控制器，已有云管家，可补注册 SML）作为一台固定设备加入查询数据，
 * 名称 / 项目 / 地址与注册页的设备卡片一致（DEVICE_INFO_310_SML）。设备详情的实时数据、模块信息与注册页的设备数据页一致，
 * 注册过 SML 时再带出 SML 数据（见 LiveDataContent）。
 */
export const REGISTERED_SML_QUERY_DEVICE_ID = "31031001";
function createRegisteredSmlDevice(workgroupId: string): QueryDevice {
  const project: OverviewProject = { id: "registered-31031001", name: "成都金浣花实业有限公司", code: "310020250001", address: "成都市浣花北路1号, 610000, 成都市", workgroupId };
  return {
    id: REGISTERED_SML_QUERY_DEVICE_ID,
    name: "B座L1",
    stewardCode: "YGJ31031001",
    projectId: project.id,
    kind: "elevator",
    controller: "LCE",
    claimed: true,
    scheduled: true,
    steward: true,
    status: "online",
    offlineDays: 0,
    isnDispatch: true,
    ownership: "company",
    contractValid: true,
    contractType: "LIS",
    contractExpiring: false,
    agreement: true,
    project,
    equipment: "elevator",
    contractPlan: "KONE Care",
    accountState: "active",
    service247: true,
    source: "IESS",
    sim: { carrier: "mobile", level: "strong", dbm: -58 },
    modules: [
      { name: "CPUc", kind: "main", online: true, serial: "316AZ251900522", type: "KCECPUc", state: "registered", version: "7.10.1.1" },
      { name: "KCESC", kind: "main", online: true, serial: "316AZ251900522", type: "Site controller", state: "registered", version: "7.10.1.1" },
    ],
  };
}
/**
 * 设备事件演示设备 38294129：事件列表第一条（最新）前后几十秒内密集分布了全部 7 类业务事件，
 * 点它进入时间戳后，时间线视图第一屏就能看到各类色块（数据见 deviceEvents.ts 的 RICH_EVENTS_DEVICE_ID）。
 */
export const RICH_EVENTS_QUERY_DEVICE_ID = "38294129";
function createRichEventsDevice(workgroupId: string): QueryDevice {
  const project: OverviewProject = { id: "demo-38294129", name: "通力电梯有限公司", code: "310020250088", address: "古城中路88号", workgroupId };
  return {
    id: RICH_EVENTS_QUERY_DEVICE_ID,
    name: "1号梯",
    stewardCode: "YGJ38294129",
    projectId: project.id,
    kind: "elevator",
    controller: "LCE",
    claimed: true,
    scheduled: true,
    steward: true,
    status: "online",
    offlineDays: 0,
    isnDispatch: true,
    ownership: "company",
    contractValid: true,
    contractType: "LIS",
    contractExpiring: false,
    agreement: true,
    project,
    equipment: "elevator",
    contractPlan: "KONE Care Premium",
    accountState: "active",
    service247: true,
    source: "IESS",
    sim: { carrier: "mobile", level: "strong", dbm: -61 },
    modules: [
      { name: "CPUc", kind: "main", online: true, serial: "316AZ251938294", type: "KCECPUc", state: "registered", version: "7.10.1.1" },
      { name: "KCESC", kind: "main", online: true, serial: "316AZ251938295", type: "Site controller", state: "registered", version: "7.10.1.1" },
    ],
  };
}
/**
 * 设备注册里全新注册的 SML 设备 00000000：注册完成（数据同步完成即记入 smlRegistrationStore）后才出现在设备查询里，解绑后消失。
 * 只有 SML、没有云管家（「只搜索云管家设备」勾选时搜不到），按非 NKE 设备展示；卡片信息与注册页一致（L3 / 标力大厦）。
 */
export const NEW_SML_QUERY_DEVICE_ID = "00000000";
function createNewSmlDevice(workgroupId: string, serial: string): QueryDevice {
  const project: OverviewProject = { id: "registered-00000000", name: "标力大厦", code: "310020250002", address: "福州市鼓楼区湖东路99号", workgroupId };
  return {
    id: NEW_SML_QUERY_DEVICE_ID,
    name: "L3",
    stewardCode: null,
    projectId: project.id,
    kind: "elevator",
    controller: "LCE",
    claimed: true,
    scheduled: true,
    steward: false,
    status: "unregistered",
    offlineDays: 0,
    isnDispatch: null,
    ownership: null,
    contractValid: true,
    contractType: "LIS",
    contractExpiring: false,
    agreement: false,
    project,
    equipment: "elevator",
    contractPlan: "KONE Care",
    accountState: "active",
    service247: false,
    source: "IESS",
    sim: { carrier: "mobile", level: "strong", dbm: -60 },
    modules: [{ name: "SML", kind: "main", online: true, serial, type: "SML", state: "registered", version: "1.2.11" }],
  };
}
/**
 * 设备注册里的 00000001（LCE 设备）：出厂已注册 SML，之后可以补注册云管家，所以设备查询里一直能找到。
 * 补注册云管家后变成云管家设备（在线、带云管家编号），模块多出云管家的 CPUc / KCESC；SML 被解绑后只剩云管家。
 */
export const LCE_SML_QUERY_DEVICE_ID = LCE_SML_REGISTERED_EQUIPMENT_NUMBER;
/** 00000001 的 SML：未操作过时是出厂注册的默认 SML（与注册页一致），解绑后为 null。 */
export function getLceDeviceSml(): SmlRegistration | null {
  const stored = getRegisteredSml(LCE_SML_QUERY_DEVICE_ID);
  return stored === undefined ? { serial: DEMO_SML_SERIAL, software: "1.0.4", registrationTime: "2026/03/02 00:00:00" } : stored;
}
function createLceSmlDevice(workgroupId: string, sml: SmlRegistration | null, cloudSerial: string | null): QueryDevice {
  const base = createNewSmlDevice(workgroupId, sml?.serial ?? "");
  const cloud = cloudSerial !== null;
  const project = { ...base.project!, id: "registered-00000001", code: "310020250003" };
  return {
    ...base,
    id: LCE_SML_QUERY_DEVICE_ID,
    project,
    projectId: project.id,
    steward: cloud,
    status: cloud ? "online" : "unregistered",
    stewardCode: cloud ? "YGJ00000001" : null,
    isnDispatch: cloud ? true : null,
    ownership: cloud ? "company" : null,
    agreement: cloud,
    modules: [
      ...(cloud ? createCloudModules(cloudSerial).filter((module) => module.kind === "main").map((module) => ({ name: module.title, kind: "main" as const, online: true, serial: module.rows[0].value, type: module.rows.find((row) => row.label.cn === "类型ID")?.value ?? "-", state: "registered" as const, version: "7.10.1.1" })) : []),
      ...(sml ? [{ name: "SML", kind: "main" as const, online: true, serial: sml.serial, type: "SML", state: "registered" as const, version: sml.software }] : []),
    ],
  };
}
/**
 * 设备注册里的设备在设备详情 · 实时数据要展示的两套数据（与注册页的设备数据页一致）：
 * 云管家模块列表（没有为 null）和 SML（没有为 null）。不是这几台设备时返回 null。
 */
export function getRegistrationDeviceData(id: string): { cloud: CloudModule[] | null; sml: SmlRegistration | null } | null {
  if (id === REGISTERED_SML_QUERY_DEVICE_ID) return { cloud: CLOUD_MODULES_310_SML, sml: getRegisteredSml(id) ?? null };
  if (id === LCE_SML_QUERY_DEVICE_ID) {
    const cloudSerial = getRegisteredCloudSerial(id);
    return { cloud: cloudSerial ? createCloudModules(cloudSerial) : null, sml: getLceDeviceSml() };
  }
  if (id === NEW_SML_QUERY_DEVICE_ID) {
    const sml = getRegisteredSml(id);
    // 软件版本与注册页一致（全新 SML 设备的主模块卡片沿用 310 演示值 1.2.11）
    return sml ? { cloud: null, sml: { ...sml, software: CONNECTION_310_REGISTRATION_DATA.software } } : null;
  }
  return null;
}
// 演示组梯的规格（GROUP_DEMO_SPECS）定义在 deviceOverview.ts，设备总览与设备查询共用；这里补齐设备查询卡片需要的字段
function createGroupDemoDevices(workgroupId: string): QueryDevice[] {
  return GROUP_DEMO_SPECS.flatMap(({ groupId, project: projectSeed, members }) => {
    const project: OverviewProject = { ...projectSeed, workgroupId };
    return members.map(({ id, name, offline }, index) => {
      const online = !offline;
      const base = createNewSmlDevice(workgroupId, `KM5226892${id}`);
      return {
        ...base,
        id,
        name,
        project,
        projectId: project.id,
        steward: online,
        status: online ? "online" : "unregistered",
        stewardCode: online ? `YGJ${id}` : null,
        agreement: online,
        group: { id: groupId, role: index === 0 ? "main" : "sub" },
      } satisfies QueryDevice;
    });
  });
}

/** 同组的全部设备：主梯在前，副梯按原顺序；不是组梯时返回空数组。 */
export function getGroupMembers(edition: AppEdition, device: QueryDevice): QueryDevice[] {
  const group = device.group;
  if (!group) return [];
  const members = getQueryDataset(edition).devices.filter((item) => item.group?.id === group.id);
  return [...members.filter((item) => item.group?.role === "main"), ...members.filter((item) => item.group?.role !== "main")];
}

/**
 * 最近查看列表按组梯合并：同一组只出现一次（位置取组内最先出现的那台），以主梯为代表，其余成员挂在下面。
 * 单梯原样保留。
 */
export function groupRecentDevices(edition: AppEdition, devices: QueryDevice[]): { device: QueryDevice; members: QueryDevice[] }[] {
  const seen = new Set<string>();
  const items: { device: QueryDevice; members: QueryDevice[] }[] = [];
  for (const device of devices) {
    if (!device.group) {
      items.push({ device, members: [] });
      continue;
    }
    if (seen.has(device.group.id)) continue;
    seen.add(device.group.id);
    const [main, ...subs] = getGroupMembers(edition, device);
    items.push({ device: main ?? device, members: subs });
  }
  return items;
}

/**
 * 搜索结果按组梯合并：同一组只出现一张主梯卡片（即使主梯本身没命中），副梯挂在下面；单梯原样保留。
 * hits：本组里被搜索命中的设备编号。
 * autoExpand：用关键字搜索、命中了副梯但没命中主梯时为 true —— 默认展开这一组，并把焦点落在命中的副梯上。
 * 只用筛选条件（没有关键字），或关键字同时命中了主梯（例如搜项目名，整组都命中）时保持折叠。
 */
export function groupSearchResults(
  edition: AppEdition,
  devices: QueryDevice[],
  keyword: string,
): { device: QueryDevice; members: QueryDevice[]; hits: Set<string>; autoExpand: boolean }[] {
  const hitsByGroup = new Map<string, Set<string>>();
  for (const device of devices) {
    if (!device.group) continue;
    const hits = hitsByGroup.get(device.group.id) ?? new Set<string>();
    hits.add(device.id);
    hitsByGroup.set(device.group.id, hits);
  }
  const seen = new Set<string>();
  const items: { device: QueryDevice; members: QueryDevice[]; hits: Set<string>; autoExpand: boolean }[] = [];
  for (const device of devices) {
    if (!device.group) {
      items.push({ device, members: [], hits: new Set([device.id]), autoExpand: false });
      continue;
    }
    if (seen.has(device.group.id)) continue;
    seen.add(device.group.id);
    const [main, ...subs] = getGroupMembers(edition, device);
    const hits = hitsByGroup.get(device.group.id) ?? new Set<string>();
    const mainHit = main ? hits.has(main.id) : false;
    items.push({ device: main ?? device, members: subs, hits, autoExpand: Boolean(keyword.trim()) && !mainHit && subs.some((sub) => hits.has(sub.id)) });
  }
  return items;
}

/** 按注册状态动态加入的设备（不进缓存：注册 / 解绑后立刻生效）。 */
function dynamicDevices(edition: AppEdition): QueryDevice[] {
  const { workgroupId, tenant } = getQueryDataset(edition).anchor;
  const devices: QueryDevice[] = [];
  const newSml = getRegisteredSml(NEW_SML_QUERY_DEVICE_ID);
  if (newSml) devices.push({ ...createNewSmlDevice(workgroupId, newSml.serial), tenant });
  const lceSml = getLceDeviceSml();
  const lceCloud = getRegisteredCloudSerial(LCE_SML_QUERY_DEVICE_ID);
  if (lceSml || lceCloud) devices.push({ ...createLceSmlDevice(workgroupId, lceSml, lceCloud), tenant });
  return devices;
}
const cache = new Map<AppEdition, { devices: QueryDevice[]; byId: Map<string, QueryDevice>; anchor: { workgroupId: string; tenant?: string } }>();

function getQueryDataset(edition: AppEdition) {
  let entry = cache.get(edition);
  if (!entry) {
    const dataset = getOverviewDataset(edition);
    const projects = new Map(dataset.projects.map((project) => [project.id, project]));
    const tenantByWorkgroup = buildTenantLookup(dataset.org);
    // 演示组梯在设备总览数据里也有一份；设备查询这边用 createGroupDemoDevices 生成（卡片字段与注册页演示设备一致），这里先跳过
    const devices = dataset.devices.filter((device) => !device.group).map((device) => {
      const project = projects.get(device.projectId);
      return { ...toQueryDevice(device, project), tenant: project ? tenantByWorkgroup.get(project.workgroupId) : undefined };
    });
    // 设备注册里的已注册设备 31031001 也能在设备查询里找到（工作组借用第一个项目的，便于数据范围筛选）
    const anchor = dataset.projects[0];
    const registered = createRegisteredSmlDevice(anchor?.workgroupId ?? "");
    devices.unshift({ ...registered, tenant: anchor ? tenantByWorkgroup.get(anchor.workgroupId) : undefined });
    devices.unshift({ ...createRichEventsDevice(anchor?.workgroupId ?? ""), tenant: anchor ? tenantByWorkgroup.get(anchor.workgroupId) : undefined });
    // 演示组梯（模拟数据）
    devices.push(...createGroupDemoDevices(anchor?.workgroupId ?? "").map((device) => ({ ...device, tenant: anchor ? tenantByWorkgroup.get(anchor.workgroupId) : undefined })));
    entry = { devices, byId: new Map(devices.map((device) => [device.id, device])), anchor: { workgroupId: anchor?.workgroupId ?? "", tenant: anchor ? tenantByWorkgroup.get(anchor.workgroupId) : undefined } };
    cache.set(edition, entry);
  }
  return entry;
}

export const getQueryDevice = (edition: AppEdition, id: string) => getQueryDataset(edition).byId.get(id) ?? dynamicDevices(edition).find((device) => device.id === id);

/**
 * 通力匹配设备编号、设备名称、项目编号、项目名称、项目地址；仟帆把项目编号换成云管家编号（模糊匹配）。
 * 「多设备查询」开启时关键词可用中英文逗号或空格分隔多个，任一命中即可；关闭时整串作为一个关键词。
 */
export function searchDevices(
  edition: AppEdition,
  { keyword, stewardOnly, multi = false, filters }: { keyword: string; stewardOnly: boolean; multi?: boolean; filters: DeviceFilters },
) {
  const keywords = (multi ? keyword.split(/[,，\s]+/) : [keyword])
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  return [...dynamicDevices(edition), ...getQueryDataset(edition).devices].filter((device) => {
    if (stewardOnly && !device.steward) return false;
    if (!matchesDeviceFilters(device, filters)) return false;
    if (keywords.length === 0) return true;
    // 仟帆：支持按云管家编号模糊匹配，不再按项目编号搜索；通力保持设备编号 / 项目编号
    const fields =
      edition === "qianfan"
        ? [device.id, device.name, device.stewardCode ?? "", device.project?.name ?? "", device.project?.address ?? ""]
        : [device.id, device.name, device.project?.code ?? "", device.project?.name ?? "", device.project?.address ?? ""];
    const haystack = fields.map((value) => value.toLowerCase());
    return keywords.some((item) => haystack.some((value) => value.includes(item)));
  });
}

// ---------------------------------------------------------------------------
// 最近查看：按平台 + 账号存在 localStorage，「下次再次进入」时展示
// ---------------------------------------------------------------------------

const RECENT_LIMIT = 10;
const recentKey = (edition: AppEdition, email: string) => `iot-essential:recent-devices:${edition}:${email || "guest"}`;

export function loadRecentDeviceIds(edition: AppEdition, email: string): string[] {
  try {
    const raw = window.localStorage.getItem(recentKey(edition, email));
    const ids = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

/** 记录一次查看：移到最前，最多保留 10 台。 */
export function pushRecentDeviceId(edition: AppEdition, email: string, id: string): string[] {
  const next = [id, ...loadRecentDeviceIds(edition, email).filter((item) => item !== id)].slice(0, RECENT_LIMIT);
  try {
    window.localStorage.setItem(recentKey(edition, email), JSON.stringify(next));
  } catch {
    // 隐私模式等场景写入失败时，只在本次会话内生效
  }
  return next;
}
