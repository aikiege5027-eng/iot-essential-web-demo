// 这里不用 cn()：tailwind-merge 会把自定义字号类 text-foot12 当成颜色类，与 text-success 等冲突后丢掉
import cn from "clsx";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { QueryDevice } from "../../data/deviceQuery";
import { ChevronDownIcon } from "../icons/device-detail-icons";
import type { Language } from "./copy";
import { stewardStatusText } from "./DeviceTags";

/**
 * 组梯（并联 / 群控）在设备卡片上的两处表达，Web 与移动端共用：
 *   · GroupRoleTag：梯名与设备号之间的「主 / 副」文字标签（标题前的图标同时换成 elevator-group）。
 *   · GroupMembersRow：最近查看里，组梯折叠成一张主梯卡片，卡片底部一行列出同组其他梯 + 展开 / 收起开关。
 * 预览确认稿：方案 1（卡片底部加「同组梯」信息），不用色块堆叠。
 */

const COPY = {
  cn: {
    main: "主",
    sub: "副",
    mainLabel: "主梯",
    subLabel: "副梯",
    count: (n: number) => `同组 ${n} 台`,
    expand: "展开",
    collapse: "收起",
    expandSubs: "展开副梯",
    collapseSubs: "收起副梯",
    toggleLabel: (open: boolean, n: number) => (open ? `收起同组 ${n} 台` : `展开同组 ${n} 台`),
    siblingsLabel: "同组其他设备",
    openSibling: (name: string, id: string, main: boolean) => `查看同组${main ? "主梯" : "副梯"} ${name}（${id}）详情`,
  },
  en: {
    main: "Main",
    sub: "Sub",
    mainLabel: "Main elevator",
    subLabel: "Sub elevator",
    count: (n: number) => `${n} more in group`,
    expand: "Expand",
    collapse: "Collapse",
    expandSubs: "Show sub elevators",
    collapseSubs: "Hide sub elevators",
    toggleLabel: (open: boolean, n: number) => (open ? `Collapse ${n} grouped elevators` : `Expand ${n} grouped elevators`),
    siblingsLabel: "Other elevators in this group",
    openSibling: (name: string, id: string, main: boolean) => `Open ${main ? "main" : "sub"} elevator ${name} (${id})`,
  },
};

/** 「主」：品牌浅底 + 品牌字 + 品牌描边；「副」：组件灰底 + 次要文字 + 控件描边。主副靠文字区分，颜色只作辅助。 */
export function GroupRoleTag({ role, language }: { role: "main" | "sub"; language: Language }) {
  const t = COPY[language];
  const isMain = role === "main";
  return (
    <span
      className={cn(
        "inline-flex h-5 shrink-0 items-center whitespace-nowrap rounded-xs border px-1.5 text-foot12 font-medium",
        isMain ? "border-brand-base bg-brand-light text-brand" : "border-component-border bg-component text-secondary-text",
      )}
    >
      <span aria-hidden="true">{isMain ? t.main : t.sub}</span>
      <span className="sr-only">{isMain ? t.mainLabel : t.subLabel}</span>
    </span>
  );
}

/**
 * Web 列表卡片里组梯的编号胶囊：「主 | 80000001」/「副 | 80000002」，编号前不带「#」。
 * 外框与单梯的设备编号胶囊相同（圆角 6、stroke 描边、白底、14/22 Medium）；「主 / 副」与编号同色（主文字色），
 * 中间的竖线用 component-stroke，比文字淡。name 传入时在最前面加梯号（同组成员胶囊：「L2 副 | 80000002」）。
 */
export function GroupIdChip({ device, language, name }: { device: QueryDevice; language: Language; name?: string }) {
  const t = COPY[language];
  const isMain = device.group?.role === "main";
  return (
    <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-stroke bg-container px-1.5 py-0.5 text-body font-medium text-primary-text tabular-nums">
      {name && <span>{name}</span>}
      <span aria-hidden="true">{isMain ? t.main : t.sub}</span>
      <span className="sr-only">{isMain ? t.mainLabel : t.subLabel}</span>
      <span aria-hidden="true" className="h-3 w-px shrink-0 bg-stroke" />
      <span>{device.id}</span>
    </span>
  );
}

/**
 * 设备详情页顶部卡片底部：同组其他设备（主梯在前），胶囊可点击，直接切到那台设备的详情。
 * 胶囊外框与编号胶囊一致；可点击态 hover 描边与文字变品牌色，键盘聚焦显示统一焦点环。
 */
export function GroupSiblingsRow({ siblings, language, onOpen }: { siblings: QueryDevice[]; language: Language; onOpen: (device: QueryDevice) => void }) {
  const t = COPY[language];
  return (
    <ul aria-label={t.siblingsLabel} className="m-0 flex list-none flex-wrap gap-2 p-0">
      {siblings.map((sibling) => (
        <li key={sibling.id} className="flex">
          <button
            type="button"
            onClick={() => onOpen(sibling)}
            aria-label={t.openSibling(sibling.name, sibling.id, sibling.group?.role === "main")}
            className="group/sibling cursor-pointer rounded-md border-0 bg-transparent p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-focus"
          >
            <span className="contents [&>span]:transition-colors group-hover/sibling:[&>span]:border-brand-base group-hover/sibling:[&>span]:text-brand">
              <GroupIdChip device={sibling} language={language} name={sibling.name} />
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

const DOT_TONE: Record<QueryDevice["status"], string> = {
  online: "text-success",
  disconnected: "text-warning",
  offline: "text-error",
  unregistered: "text-placeholder",
};

/**
 * 主梯卡片底部的「同组梯」信息行：分割线 + 「同组 N 台」+ 成员胶囊（梯号、设备号、云管家状态圆点）+ 展开开关。
 * 展开后胶囊隐藏（下面已经列出完整子卡片），只留台数与「收起」。
 * compact：移动端胶囊只放梯号，不放设备号。
 * 整行用 relative（不设 z-index）：按文档顺序排在卡片拉伸点击区（::after）之后，点开关不会误进主梯详情；
 * 也不会盖到吸顶的搜索工具栏（z-10）上面。
 */
export function GroupMembersRow({
  members,
  language,
  expanded,
  controlsId,
  onToggle,
  compact = false,
}: {
  members: QueryDevice[];
  language: Language;
  expanded: boolean;
  controlsId: string;
  onToggle: () => void;
  compact?: boolean;
}) {
  const t = COPY[language];
  // Web：不加分隔线、不显示「同组 N 台」，展开开关 14/22 无 hover 底色，成员胶囊与主梯编号胶囊同外框（「L2 副 | 80000002」），展开后也保留
  if (!compact) {
    return (
      <div className="relative flex items-center gap-2 text-foot12 text-secondary-text">
        {/* 展开 / 收起都保留成员胶囊 */}
        <ul className="m-0 flex min-w-0 list-none flex-wrap gap-2 p-0">
          {members.map((member) => (
            <li key={member.id} className="flex">
              <GroupIdChip device={member} language={language} name={member.name} />
            </li>
          ))}
        </ul>
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={controlsId}
          aria-label={t.toggleLabel(expanded, members.length)}
          onClick={onToggle}
          className="ml-auto inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xs border-0 bg-transparent p-0 text-body font-normal text-link focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-base"
        >
          {expanded ? t.collapseSubs : t.expandSubs}
          <ChevronDownIcon className={cn("size-4 transition-transform motion-reduce:transition-none", expanded && "rotate-180")} />
        </button>
      </div>
    );
  }
  // 移动端（compact）：保持原样，「同组 N 台」+ 只放梯号的小胶囊
  return (
    <div className="relative flex items-center gap-2 border-t border-stroke pt-3 text-foot12 text-secondary-text">
      <span className="shrink-0">{t.count(members.length)}</span>
      {!expanded && (
        <ul className="m-0 flex min-w-0 list-none flex-wrap gap-1 p-0">
          {members.map((member) => (
            <li
              key={member.id}
              className="inline-flex h-5 items-center gap-1 rounded-xs border border-stroke bg-container px-1.5 text-primary-text tabular-nums"
            >
              <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full bg-current", DOT_TONE[member.status])} />
              {member.name}
              {!compact && <span className="text-secondary-text">#{member.id}</span>}
              <span className="sr-only">{stewardStatusText(member, language)}</span>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={controlsId}
        aria-label={t.toggleLabel(expanded, members.length)}
        onClick={onToggle}
        className="ml-auto inline-flex h-5 shrink-0 cursor-pointer items-center gap-1 rounded-xs border-0 bg-transparent px-1 text-foot12 font-normal text-link hover:bg-brand-light focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-base"
      >
        {expanded ? t.collapse : t.expand}
        <ChevronDownIcon className={cn("size-4 transition-transform motion-reduce:transition-none", expanded && "rotate-180")} />
      </button>
    </div>
  );
}

/**
 * 展开后的副梯列表：缩进 24 挂在主梯下面，左侧虚线树（同模块信息的连接线）。Web 与移动端相同。
 * 连接线用一个 SVG 画：一条竖线从主梯底部画到最后一张副梯，在最后一张的中线处圆角转弯（└，半径 8）；
 * 中间每张副梯各一段横线。竖线和转弯是同一条路径，虚线（3 实 2 空）间距连续均匀。
 * 卡片高度会随内容和窗口宽度变化，所以用 ResizeObserver 量出每张卡片的中线位置。
 */
const TREE_X = 10.5; // 竖线 x（缩进 24 内，留 13.5 给横线）
const TREE_INDENT = 24;
const TREE_RADIUS = 8;
const TREE_TOP = 8; // 列表上方的间距（mt-2）：竖线从主梯底部开始

export function GroupChildren({ id, children }: { id: string; compact?: boolean; children: ReactNode }) {
  const listRef = useRef<HTMLUListElement>(null);
  const [layout, setLayout] = useState<{ height: number; mids: number[] }>({ height: 0, mids: [] });
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const measure = () => {
      // 只量 <li>（列表里还有连接线的 <svg>）
      const mids = Array.from(list.querySelectorAll<HTMLLIElement>(":scope > li")).map((item) => item.offsetTop + item.offsetHeight / 2);
      setLayout({ height: list.offsetHeight, mids });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    list.querySelectorAll(":scope > li").forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, [children]);

  const { height, mids } = layout;
  const last = mids[mids.length - 1];
  // 竖线 + 最后一张的圆角转弯；SVG 原点在列表顶部上方 TREE_TOP 处，所以 y 都加 TREE_TOP
  const trunk =
    last === undefined
      ? ""
      : `M${TREE_X} 0 V${last + TREE_TOP - TREE_RADIUS} A${TREE_RADIUS} ${TREE_RADIUS} 0 0 0 ${TREE_X + TREE_RADIUS} ${last + TREE_TOP} H${TREE_INDENT - 2}`;
  const branches = mids.slice(0, -1).map((mid) => `M${TREE_X} ${mid + TREE_TOP} H${TREE_INDENT - 2}`).join(" ");

  return (
    <ul ref={listRef} id={id} className="relative m-0 mt-2 flex list-none flex-col gap-2 p-0 pl-6">
      {height > 0 && (
        <svg
          aria-hidden="true"
          focusable="false"
          className="pointer-events-none absolute -top-2 left-0 overflow-visible"
          width={TREE_INDENT}
          height={height + TREE_TOP}
          fill="none"
        >
          <path d={`${trunk} ${branches}`} stroke="var(--component-border)" strokeWidth={1} strokeDasharray="3 2" />
        </svg>
      )}
      {children}
    </ul>
  );
}

/** 子卡片外层（连接线由 GroupChildren 的 SVG 统一画）。 */
export function GroupChildItem({ children }: { compact?: boolean; children: ReactNode }) {
  return <li className="relative">{children}</li>;
}
