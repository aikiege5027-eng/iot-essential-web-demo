import type { AppEdition } from "../../data/accounts";
import { getGroupMembers, type QueryDevice } from "../../data/deviceQuery";
import { getWorkgroupPath } from "../../data/deviceOverview";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Tooltip } from "tdesign-react";
import { EscalatorIcon, WalkwayIcon } from "../icons/device-detail-icons";
import { ElevatorGroupIcon, ElevatorIcon, NodeIcon } from "../icons/device-icons";
import { StatusLabel } from "../StatusLabel";
// 这里不用 cn()：tailwind-merge 会把自定义字号类 text-foot12 / text-body 当成颜色类，与 text-brand 等冲突后丢掉
import cn from "clsx";
import { deviceQueryCopy, type Language } from "./copy";
import { InfoCircleIcon } from "../icons/info-circle";
import { LifecycleTag, RegistrationSourceTag, ServiceTag, SimStatusTag, StewardStatusTag } from "./DeviceTags";
import { GroupIdChip, GroupMembersRow, GroupSiblingsRow } from "./GroupElevator";

/**
 * 设备信息卡（Figma IOT Delivery 组件「Component 08 - 搜索项目卡片」8602:34833）。
 *
 * 用在三处：设备查询的「搜索结果」（带模块列表）、「最近查看设备」、设备详情页顶部。
 *   · variant="list"   灰底卡片，整卡可点击进入详情（标题按钮 + 拉伸点击区）
 *   · variant="detail" 白底描边项目面板（Figma 5532:18192：直梯 / 扶梯 / 步道梯三种图标），设备详情页顶部，不可点击；
 *     保养合同显示合同产品名，如「有效 (KONE Care Plus)」
 */

/** marquee：详情页字段放不下时悬停慢速滚动展示全文（MarqueeText）；列表卡片保持省略号截断。 */
function Field({ label, value, marquee = false }: { label: string; value: string; marquee?: boolean }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <dt className="text-foot12 text-secondary-text">{label}</dt>
      {marquee ? (
        <dd className="m-0 min-w-0">
          <MarqueeText text={value} className="text-body font-medium text-primary-text" />
        </dd>
      ) : (
        <dd className="truncate text-body font-medium text-primary-text" title={value}>
          {value}
        </dd>
      )}
    </div>
  );
}

function ModuleList({ device, language }: { device: QueryDevice; language: Language }) {
  const t = deviceQueryCopy[language];
  return (
    <ul aria-label={t.modulesLabel(device.name)} className="flex w-full flex-col gap-0.5">
      {device.modules.map((module) => {
        const isMain = module.kind === "main";
        return (
          <li
            key={module.name}
            className={cn(
              // 列宽按设计稿（135 / 80 / 256 / 221 / 124 / 98）的比例分配整行宽度，宽屏时均匀铺开，不在右侧留白
              "grid min-h-10 grid-cols-[minmax(120px,135fr)_minmax(64px,80fr)_minmax(0,256fr)_minmax(0,221fr)_minmax(0,124fr)_minmax(0,98fr)] items-center gap-6 rounded-md bg-container px-6 py-2 text-body text-primary-text",
              isMain && "font-medium",
            )}
          >
            <span className="flex items-center gap-2">
              {!isMain && (
                <span aria-hidden="true" className="flex size-6 items-center justify-center rounded-md bg-component text-secondary-text">
                  <NodeIcon className="size-3.5" />
                </span>
              )}
              <span className={cn("text-h7", isMain ? "font-semibold" : "font-normal")}>{module.name}</span>
            </span>
            <StatusLabel tone={module.online ? "success" : "error"} className="font-normal">
              {module.online ? t.module.online : t.module.offline}
            </StatusLabel>
            <span className="truncate tabular-nums" title={module.serial}>
              {module.serial}
            </span>
            <span className="truncate">{module.type}</span>
            <span>{module.state === "registered" ? t.module.registered : t.module.configured}</span>
            <span className="tabular-nums">{module.version}</span>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * 「负责工作组」悬停浮层：浅色 Tooltip 展示完整组织链路（公司 / 区域 / 分公司 / 办事处 / PG / 工作组）。
 * 触发元素（字段标签旁的 ⓘ）可键盘聚焦，读屏朗读完整链路。
 */
function WorkgroupTooltip({ path, language, className, children }: { path: string[]; language: Language; className: string; children: ReactNode }) {
  const t = deviceQueryCopy[language];
  const [visible, setVisible] = useState(false);
  const summary = path.map((value, index) => `${t.orgLevels[index] ?? ""}：${value}`).join("，");
  return (
    <Tooltip
      content={
        <div className="flex max-w-[340px] flex-col gap-2 px-2 py-2">
          <p className="m-0 text-body font-medium text-primary-text">{t.orgTitle}</p>
          <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-foot12">
            {path.map((value, index) => (
              <div key={index} className="contents">
                <dt className="text-secondary-text">{t.orgLevels[index]}</dt>
                <dd className="m-0 break-words text-primary-text">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      }
      // 字段在信息行最右列：浮层右缘对齐 ⓘ 向左展开，避免超出视口
      placement="bottom-right"
      showArrow
      theme="light"
      trigger="hover"
      delay={[100, 100]}
      visible={visible}
      onVisibleChange={setVisible}
    >
      <span
        role="img"
        tabIndex={0}
        aria-label={`${t.orgTitle}：${summary}`}
        onFocus={() => setVisible(true)}
        onBlur={() => setVisible(false)}
        className={cn("cursor-default outline-none focus-visible:ring-2 focus-visible:ring-brand-focus", className)}
      >
        {children}
      </span>
    </Tooltip>
  );
}

/**
 * 单行文本，放不下时末尾显示省略号；鼠标悬停或键盘聚焦时，文字慢速向左滚动展示全文
 * （约 30px/s：开头停 1s → 滚到末尾 → 停 1.5s → 滚回开头，循环），移开即停止并恢复省略号。
 * 只在悬停时滚动，避免页面上常驻动画干扰阅读；系统开启「减少动态效果」时不滚动，仍可悬停看 title 全文。
 */
const MARQUEE_SPEED = 30;
function MarqueeText({ text, className }: { text: string; className?: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const animationRef = useRef<Animation | null>(null);
  const [overflow, setOverflow] = useState(0);
  const [running, setRunning] = useState(false);
  useEffect(() => {
    const box = boxRef.current;
    const inner = textRef.current;
    if (!box || !inner) return;
    // 容器 overflow-hidden 时 scrollWidth 即文字全宽（内层 span 为 inline，自身 scrollWidth 为 0）
    const update = () => setOverflow(Math.max(0, Math.ceil(box.scrollWidth - box.clientWidth)));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(box);
    return () => observer.disconnect();
  }, [text]);
  const stop = () => {
    animationRef.current?.cancel();
    animationRef.current = null;
    setRunning(false);
  };
  const start = () => {
    const inner = textRef.current;
    if (!inner || overflow <= 0 || animationRef.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const move = (overflow / MARQUEE_SPEED) * 1000;
    const holdStart = 1000;
    const holdEnd = 1500;
    const total = holdStart + move + holdEnd + move;
    animationRef.current = inner.animate(
      [
        { transform: "translateX(0)", offset: 0 },
        { transform: "translateX(0)", offset: holdStart / total },
        { transform: `translateX(-${overflow}px)`, offset: (holdStart + move) / total },
        { transform: `translateX(-${overflow}px)`, offset: (holdStart + move + holdEnd) / total },
        { transform: "translateX(0)", offset: 1 },
      ],
      { duration: total, iterations: Infinity, easing: "linear" },
    );
    setRunning(true);
  };
  useEffect(() => stop, []);
  // 文字或宽度变化时停止当前滚动，下次悬停按新距离重新计算
  useEffect(() => { stop(); }, [text, overflow]);
  const truncated = overflow > 0;
  return (
    <div
      ref={boxRef}
      title={text}
      tabIndex={truncated ? 0 : undefined}
      onMouseEnter={start}
      onMouseLeave={stop}
      onFocus={start}
      onBlur={stop}
      className={cn(
        "overflow-hidden whitespace-nowrap rounded-xs outline-none focus-visible:ring-2 focus-visible:ring-brand-focus",
        // 滚动中去掉省略号，否则 Chrome 会在原位置继续画「…」挡住文字
        running ? "text-clip" : "text-ellipsis",
        className,
      )}
    >
      <span ref={textRef} className={running ? "inline-block will-change-transform" : undefined}>
        {text}
      </span>
    </div>
  );
}

const EQUIPMENT_ICON = { elevator: ElevatorIcon, escalator: EscalatorIcon, walkway: WalkwayIcon };

export function DeviceInfoCard({
  device,
  language,
  variant = "list",
  edition,
  showModules = false,
  onOpen,
  groupMembers,
  highlighted = false,
  onOpenGroupDevice,
}: {
  device: QueryDevice;
  language: Language;
  variant?: "list" | "detail";
  /** 最近查看里组梯折叠成主梯卡片时传入：卡片底部显示「同组梯」信息行与展开开关 */
  groupMembers?: { members: QueryDevice[]; expanded: boolean; controlsId: string; onToggle: () => void };
  /** 关键字搜索命中的副梯：组梯自动展开后，用品牌色描边标出当前搜索的那一台 */
  highlighted?: boolean;
  /** 详情页：点同组其他设备的胶囊，切到那台设备的详情 */
  onOpenGroupDevice?: (device: QueryDevice) => void;
  /** 仟帆的卡片（列表与详情页顶部）：去掉保养合同 / 云管家协议、24/7 与注册平台标签，增加所属租户；不传则保持通力的完整展示 */
  edition?: AppEdition;
  showModules?: boolean;
  onOpen?: () => void;
}) {
  const t = deviceQueryCopy[language];
  const clickable = variant === "list" && Boolean(onOpen);
  const isDetail = variant === "detail";
  // 仟帆：列表卡片与详情页顶部卡片内容一致（字段：所属项目 / 项目地址 / 所属租户；标签：云管家状态 / 物联卡 / 已禁用·已删除）
  const isQianfanList = edition === "qianfan";
  // 详情页底部的同组其他设备（主梯在前，不含自己）
  const groupSiblings = isDetail && device.group ? getGroupMembers(edition ?? "iot", device).filter((item) => item.id !== device.id) : [];
  // 组梯（并联 / 群控）用 elevator-group 图标代替单梯图标
  const EquipmentIcon = device.group ? ElevatorGroupIcon : EQUIPMENT_ICON[device.equipment];
  // 详情页：设备所属的完整组织链路（公司-区域-分公司-办事处-PG-工作组），在「负责工作组」字段的 ⓘ 里悬停查看
  // 列表卡片（最近查看 / 搜索结果）也显示「负责工作组」，但只显示值：不带 ⓘ 和组织链路，卡片本身可点进详情查看完整链路
  const orgPath = device.project ? getWorkgroupPath(edition ?? "iot", device.project.workgroupId) : [];
  const showWorkgroup = orgPath.length > 0;
  // 工作组节点 label 形如「KCCJ0021 孙一鸣/周文斌/吴志刚」：编号 + 成员姓名一起显示，固定宽度内横向滚动看全文
  const workgroupLabel = orgPath[orgPath.length - 1] ?? "";
  // 详情页信息行的「负责工作组」字段，标签旁 ⓘ 悬停看完整组织链路；列表卡片与其他字段同样式，单行省略
  const workgroupField = !isDetail ? (
    <Field label={t.orgTitle} value={workgroupLabel} />
  ) : (
    <div className="flex min-w-0 flex-1 flex-col">
      <dt className="flex items-center gap-1 text-foot12 text-secondary-text">
        {t.orgTitle}
        <WorkgroupTooltip path={orgPath} language={language} className="inline-flex size-4 shrink-0 rounded-full text-icon-inactive">
          <InfoCircleIcon className="size-4" />
        </WorkgroupTooltip>
      </dt>
      <dd className="m-0">
        {/* 随列宽自适应，最宽 240（约 1920 屏宽时的列宽），屏幕变窄时随列收缩 */}
        <MarqueeText text={workgroupLabel} className="w-full max-w-60 text-body font-medium text-primary-text tabular-nums" />
      </dd>
    </div>
  );
  const title = (
    <>
      <EquipmentIcon className="size-7 shrink-0 text-icon-primary" />
      {/* 项目面板（详情页）标题 18/26，列表卡片 16/24 */}
      <span className={cn("truncate font-medium text-primary-text", isDetail ? "text-h6" : "text-h7")}>{device.name}</span>
      {device.group ? (
        // 组梯（列表卡片与详情页一致）：「主 / 副」放进编号胶囊，「主 | 80000001」，编号前不带「#」
        <GroupIdChip device={device} language={language} />
      ) : (
        <span className="shrink-0 rounded-md border border-stroke bg-container px-1.5 py-0.5 text-body font-medium text-primary-text tabular-nums">
          {/* 详情页编号前不带「#」；列表卡片保持 #编号 */}
          {isDetail ? device.id : `#${device.id}`}
        </span>
      )}
    </>
  );

  return (
    <article
      data-search-hit={highlighted || undefined}
      className={cn(
        "relative flex flex-col",
        // 与输入框 / 选择框的激活态一致：1px 品牌色描边（内侧，不占布局）+ 外侧 2px brand-color-focus 光晕
        highlighted && "shadow-[inset_0_0_0_1px_var(--brand-color),0_0_0_2px_var(--brand-color-focus)]",
        // 列表：灰底卡片（8602:34833）；详情：白底描边项目面板（5532:18192，px 29 / py 17 / gap 24）
        isDetail
          ? "gap-6 rounded-lg border border-stroke bg-container px-[29px] py-[17px]"
          : "gap-4 rounded-md bg-secondarycontainer px-5 py-[15px]",
        // 焦点环只在键盘聚焦时出现（:focus-visible），鼠标点击不显示；hover 底色为默认灰与 hover 灰按 8:2 混合（约 #f1f3f6）
        clickable &&
          "transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-focus hover:bg-[color-mix(in_srgb,var(--bg-color-secondarycontainer),var(--bg-color-secondarycontainer-hover)_20%)]",
      )}
    >
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        {clickable ? (
          <h3 className="m-0 min-w-0 text-body font-normal">
            {/* 拉伸点击区：按钮的 ::after 覆盖整张卡片，读屏只朗读这一个按钮 */}
            <button
              type="button"
              onClick={onOpen}
              aria-label={t.openDevice(device.name, device.id)}
              className="flex min-w-0 items-center gap-2 border-0 bg-transparent p-0 text-left outline-none after:absolute after:inset-0 after:rounded-md after:content-['']"
            >
              {title}
            </button>
          </h3>
        ) : (
          <h2 className="m-0 flex min-w-0 items-center gap-2 text-body font-normal">{title}</h2>
        )}

        {/* 标签顺序与 Figma 卡片 8602:34833 一致：24/7 → 云管家状态 → 注册来源 → 物联卡；未注册设备没有后两项 */}
        <div className="flex flex-wrap items-center gap-2">
          {/* 仟帆：已删除的设备在标签群最左侧多一个「已删除」标签（已禁用不再显示标签） */}
          {isQianfanList && device.accountState === "deleted" && <LifecycleTag state="deleted" language={language} />}
          {!isQianfanList && device.service247 && <ServiceTag language={language} />}
          <StewardStatusTag device={device} language={language} />
          {!isQianfanList && device.source && <RegistrationSourceTag source={device.source} language={language} />}
          {device.source && <SimStatusTag sim={device.sim} language={language} />}
        </div>
      </header>

      <dl className="m-0 flex items-center gap-6">
        <Field marquee={isDetail} label={t.fields.project} value={device.project?.name ?? "-"} />
        <span aria-hidden="true" className="h-5 w-px shrink-0 bg-stroke" />
        <Field marquee={isDetail} label={t.fields.address} value={device.project?.address ?? "-"} />
        <span aria-hidden="true" className="h-5 w-px shrink-0 bg-stroke" />
        {isQianfanList ? (
          <>
            <Field marquee={isDetail} label={t.fields.tenant} value={device.tenant ?? "-"} />
            {showWorkgroup ? (
              <>
                <span aria-hidden="true" className="h-5 w-px shrink-0 bg-stroke" />
                {workgroupField}
              </>
            ) : (
              // 第四列留空：保持四列等分的版式，不放分割线
              <div aria-hidden="true" className="min-w-0 flex-1" />
            )}
          </>
        ) : (
          <>
            <Field marquee={isDetail}
              label={t.fields.contract}
              value={device.contractValid ? (isDetail && device.contractPlan ? `${t.valid} (${device.contractPlan})` : t.valid) : t.invalid}
            />
            <span aria-hidden="true" className="h-5 w-px shrink-0 bg-stroke" />
            <Field marquee={isDetail} label={t.fields.agreement} value={device.agreement ? t.valid : t.invalid} />
            {showWorkgroup && (
              <>
                <span aria-hidden="true" className="h-5 w-px shrink-0 bg-stroke" />
                {workgroupField}
              </>
            )}
          </>
        )}
      </dl>

      {showModules && device.modules.length > 0 && <ModuleList device={device} language={language} />}

      {/* 详情页：同组其他设备，可点击切换详情 */}
      {isDetail && groupSiblings.length > 0 && onOpenGroupDevice && (
        <GroupSiblingsRow siblings={groupSiblings} language={language} onOpen={onOpenGroupDevice} />
      )}

      {groupMembers && groupMembers.members.length > 0 && (
        <GroupMembersRow
          members={groupMembers.members}
          language={language}
          expanded={groupMembers.expanded}
          controlsId={groupMembers.controlsId}
          onToggle={groupMembers.onToggle}
        />
      )}
    </article>
  );
}
