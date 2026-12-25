// 这里不用 cn()：tailwind-merge 会把自定义字号类 text-foot12 / text-body 当成颜色类，与 text-success 等冲突后丢掉
import cn from "clsx";
import { useEffect, useRef, useState } from "react";
import { Drawer } from "tdesign-react";
import type { AppEdition } from "../../data/accounts";
import { getWorkgroupPath } from "../../data/deviceOverview";
import type { DeviceModule, QueryDevice } from "../../data/deviceQuery";
import { deviceQueryCopy } from "../device-query/copy";
import { RegistrationSourceTag, ServiceTag, SimStatusTag, StewardStatusTag } from "../device-query/DeviceTags";
import { EscalatorIcon, WalkwayIcon } from "../icons/device-detail-icons";
import { ElevatorGroupIcon, ElevatorIcon } from "../icons/device-icons";
import { GroupMembersRow, GroupRoleTag } from "../device-query/GroupElevator";
import { InfoCircleIcon } from "../icons/info-circle";
import { CloseMIcon } from "../icons/mobile-icons";
import type { MobileLang } from "./MobileShell";

const EQUIPMENT_ICON = { elevator: ElevatorIcon, escalator: EscalatorIcon, walkway: WalkwayIcon };

/* ---------------------------------------------------------------------------
 * 搜索卡片（按最新 Web 版更新的移动端卡片，Figma IOT Delivery 8626:40736「搜索结果」/ 8626:40922「最近查看设备」）
 *
 *   灰底卡片（secondarycontainer）圆角 6、内边距 12、内容间距 12：
 *   · 标题行：设备图标 28 + 设备名 H7 Medium + 编号胶囊（14/22 Medium，描边圆角 6），间距 8
 *   · 标签行：与 Web 端同一组标签（24/7 → 云管家状态 → 注册来源 → 物联卡），间距 8、可换行
 *   · 项目地址：12/20 标签 + 14/22 Medium 单行省略
 *   · 搜索结果另有模块列表：白底行圆角 4、内边距 12、行间距 2；模块名 / 序列号 / 连接状态
 * ------------------------------------------------------------------------- */

function ModuleRow({ module, language }: { module: DeviceModule; language: MobileLang }) {
  const t = deviceQueryCopy[language];
  const isMain = module.kind === "main";
  return (
    <li className="flex items-center gap-3 rounded-sm bg-container p-3">
      {/* 主模块 16/24 Semibold，子模块 14/22 Semibold。设计稿名称列 55 宽，数据里有「Nexus-D / Nexus-M」，
          放宽到 68 让名称完整显示，同时各行序列号列保持对齐 */}
      <span className={cn("w-[68px] shrink-0 whitespace-nowrap font-semibold text-primary-text", isMain ? "text-h7" : "text-body")} title={module.name}>
        {module.name}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-foot12 text-secondary-text">{t.mobileCard.serial}</span>
        <span className="truncate text-body text-primary-text tabular-nums" title={module.serial}>
          {module.serial}
        </span>
      </div>
      <div className="flex shrink-0 flex-col gap-0.5">
        <span className="text-foot12 text-secondary-text">{t.mobileCard.connection}</span>
        <span className={cn("inline-flex items-center gap-1 text-body", module.online ? "text-success" : "text-error")}>
          <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
          {module.online ? t.module.online : t.module.offline}
        </span>
      </div>
    </li>
  );
}

export function MobileDeviceCard({
  device,
  language,
  showModules = false,
  onOpen,
  groupMembers,
  nested = false,
}: {
  device: QueryDevice;
  language: MobileLang;
  showModules?: boolean;
  onOpen?: () => void;
  /** 最近查看里组梯折叠成主梯卡片时传入：卡片底部显示「同组梯」信息行（胶囊只放梯号）与展开开关 */
  groupMembers?: { members: QueryDevice[]; expanded: boolean; controlsId: string; onToggle: () => void };
  /** 组梯展开后挂在主梯下面的副梯子卡片：白底描边 */
  nested?: boolean;
}) {
  const t = deviceQueryCopy[language];
  // 组梯（并联 / 群控）用 elevator-group 图标代替单梯图标
  const EquipmentIcon = device.group ? ElevatorGroupIcon : EQUIPMENT_ICON[device.equipment];
  const title = (
    <>
      <EquipmentIcon className="size-7 shrink-0 text-icon-primary" />
      <span className="min-w-0 truncate text-h7 font-medium text-primary-text">{device.name}</span>
      {device.group && <GroupRoleTag role={device.group.role} language={language} />}
      <span className="shrink-0 rounded-md border border-stroke bg-container px-1.5 py-0.5 text-body font-medium text-primary-text tabular-nums">
        #{device.id}
      </span>
    </>
  );

  return (
    <article
      className={cn(
        "relative flex flex-col gap-3 rounded-md p-3",
        nested ? "border border-stroke bg-container" : "bg-secondarycontainer",
        // 点击反馈只用极浅的底色变化（默认灰与 hover 灰 8:2 混合）；焦点环只在键盘聚焦时出现
        onOpen &&
          "transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-focus hover:bg-[color-mix(in_srgb,var(--bg-color-secondarycontainer),var(--bg-color-secondarycontainer-hover)_20%)]",
      )}
    >
      {onOpen ? (
        <h3 className="m-0 min-w-0 text-body font-normal">
          {/* 拉伸点击区：按钮的 ::after 覆盖整张卡片，读屏只朗读这一个按钮 */}
          <button
            type="button"
            onClick={onOpen}
            aria-label={t.openDevice(device.name, device.id)}
            className="flex w-full min-w-0 cursor-pointer items-center gap-2 border-0 bg-transparent p-0 text-left outline-none after:absolute after:inset-0 after:rounded-md after:content-['']"
          >
            {title}
          </button>
        </h3>
      ) : (
        <h3 className="m-0 flex min-w-0 items-center gap-2 text-body font-normal">{title}</h3>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {device.service247 && <ServiceTag language={language} />}
        <StewardStatusTag device={device} language={language} />
        {device.source && <RegistrationSourceTag source={device.source} language={language} />}
        {device.source && <SimStatusTag sim={device.sim} language={language} />}
      </div>

      <div className="flex flex-col">
        <span className="text-foot12 text-secondary-text">{t.fields.address}</span>
        <span className="truncate text-body font-medium text-primary-text" title={device.project?.address}>
          {device.project?.address ?? "-"}
        </span>
      </div>

      {showModules && device.modules.length > 0 && (
        <ul aria-label={t.modulesLabel(device.name)} className="m-0 flex list-none flex-col gap-0.5 p-0">
          {device.modules.map((module) => (
            <ModuleRow key={module.name} module={module} language={language} />
          ))}
        </ul>
      )}

      {groupMembers && groupMembers.members.length > 0 && (
        <GroupMembersRow
          compact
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

/* ---------------------------------------------------------------------------
 * 「负责工作组」的值：单行显示，放不下时自动来回滚动（移动端没有悬停，不能像 Web 端 MarqueeText 那样悬停才滚）。
 * 节奏：开头停 1.5s → 30px/s 滚到末尾 → 停 1.5s → 滚回开头，循环；两端 12px 渐隐提示还有内容。
 * 放得下时静止右对齐；系统开启「减少动态效果」时不滚动，全文在底部面板里看。
 * ------------------------------------------------------------------------- */

const MARQUEE_SPEED = 30;
const MARQUEE_FADE = 12;
function AutoMarqueeText({ text }: { text: string }) {
  const boxRef = useRef<HTMLSpanElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const [overflow, setOverflow] = useState(0);
  useEffect(() => {
    const box = boxRef.current;
    const inner = textRef.current;
    if (!box || !inner) return;
    const update = () => setOverflow(Math.max(0, Math.ceil(inner.scrollWidth - box.clientWidth)));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(box);
    return () => observer.disconnect();
  }, [text]);
  useEffect(() => {
    const inner = textRef.current;
    if (!inner || overflow <= 0) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // 起止各多走一段渐隐宽度，让首尾文字完整露出
    const from = MARQUEE_FADE;
    const to = -overflow - MARQUEE_FADE;
    const move = ((from - to) / MARQUEE_SPEED) * 1000;
    const hold = 1500;
    const total = hold + move + hold + move;
    const animation = inner.animate(
      [
        { transform: `translateX(${from}px)`, offset: 0 },
        { transform: `translateX(${from}px)`, offset: hold / total },
        { transform: `translateX(${to}px)`, offset: (hold + move) / total },
        { transform: `translateX(${to}px)`, offset: (hold + move + hold) / total },
        { transform: `translateX(${from}px)`, offset: 1 },
      ],
      { duration: total, iterations: Infinity, easing: "linear" },
    );
    return () => animation.cancel();
  }, [overflow, text]);
  const scrolling = overflow > 0;
  return (
    <span
      ref={boxRef}
      className={cn("block min-w-0 flex-1 overflow-hidden whitespace-nowrap tabular-nums", scrolling ? "text-left" : "text-right")}
      style={
        scrolling
          ? {
              maskImage: `linear-gradient(90deg, transparent 0, #000 ${MARQUEE_FADE}px, #000 calc(100% - ${MARQUEE_FADE}px), transparent 100%)`,
              WebkitMaskImage: `linear-gradient(90deg, transparent 0, #000 ${MARQUEE_FADE}px, #000 calc(100% - ${MARQUEE_FADE}px), transparent 100%)`,
            }
          : undefined
      }
    >
      <span ref={textRef} className="inline-block">
        {text}
      </span>
    </span>
  );
}

/* ---------------------------------------------------------------------------
 * 设备详情顶部的设备卡（老版本移动端设备详情页样式，详情页待后续设计更新）：
 * 白底描边圆角 8、内边距 16；设备图标 28 + 设备名 H6 + 编号胶囊；设备标签；左标签右数值的信息行。
 * 最后一行「负责工作组」对应 Web 详情页同名字段：标签旁 ⓘ（与 Web 同一图标、同一位置）提示可查看更多，
 * 点整行从底部弹出面板，按 公司 / 区域 / 分公司 / 办事处 / PG / 工作组 列出完整组织链路（Web 端是 ⓘ 悬停浮层）。
 * ------------------------------------------------------------------------- */

export function MobileDeviceDetailCard({ device, language, edition }: { device: QueryDevice; language: MobileLang; edition: AppEdition }) {
  const t = deviceQueryCopy[language];
  const [orgOpen, setOrgOpen] = useState(false);
  const orgPath = device.project ? getWorkgroupPath(edition, device.project.workgroupId) : [];
  const workgroupLabel = orgPath[orgPath.length - 1] ?? "";
  const EquipmentIcon = device.group ? ElevatorGroupIcon : EQUIPMENT_ICON[device.equipment];
  const detailLabels = language === "cn"
    ? t.fields
    : { project: "Customer", address: "Street Address", contract: "Maintenance Contract", agreement: "24/7 Contract" };
  const rows = [
    { label: detailLabels.project, value: device.project?.name ?? "-" },
    { label: detailLabels.address, value: device.project?.address ?? "-" },
    { label: detailLabels.contract, value: device.contractValid ? (device.contractPlan ? `${t.valid} (${device.contractPlan})` : t.valid) : t.invalid },
    { label: detailLabels.agreement, value: device.agreement ? t.valid : t.invalid },
  ];

  return (
    <article className="flex flex-col gap-5 rounded-lg border border-stroke bg-container px-3 py-4">
      <div className="flex flex-col gap-4">
        <h2 className="m-0 flex min-w-0 items-center gap-3 text-body font-normal">
          <EquipmentIcon className="size-7 shrink-0 text-icon-primary" />
          <span className="min-w-0 truncate text-h6 font-medium text-primary-text">{device.name}</span>
          {device.group && <GroupRoleTag role={device.group.role} language={language} />}
          <span className="shrink-0 rounded-md border border-stroke bg-secondarycontainer px-1.5 py-0.5 text-body font-medium text-primary-text tabular-nums">
            #{device.id}
          </span>
        </h2>

        <div className="flex flex-wrap gap-1">
          {device.service247 && <ServiceTag language={language} />}
          <StewardStatusTag device={device} language={language} />
          {device.source && <RegistrationSourceTag source={device.source} language={language} />}
          {device.source && <SimStatusTag sim={device.sim} language={language} />}
        </div>
      </div>

      <div aria-hidden="true" className="h-px w-full bg-stroke" />

      <dl className="m-0 flex flex-col gap-2 text-body">
        {rows.map((row) => (
          <div key={row.label} className="flex items-start gap-3">
            <dt className="shrink-0 whitespace-nowrap text-secondary-text">{row.label}</dt>
            <dd className="m-0 min-w-0 flex-1 text-right text-primary-text">{row.value}</dd>
          </div>
        ))}
        {orgPath.length > 0 && (
          <div>
            <dt className="sr-only">{t.orgTitle}</dt>
            <dd className="m-0">
              {/* 整行是一个按钮；左右各外扩 8px 留出按下反馈的底色，文字仍与上面各行对齐 */}
              <button
                type="button"
                aria-haspopup="dialog"
                // 字段名已由上面的 sr-only <dt> 朗读，这里只读值和操作
                aria-label={language === "cn" ? `${workgroupLabel}，查看完整组织链路` : `${workgroupLabel}, view full organization path`}
                onClick={() => setOrgOpen(true)}
                className="-mx-2 flex w-[calc(100%+16px)] cursor-pointer items-center gap-3 rounded-sm border-0 bg-transparent px-2 py-0 text-left text-body font-normal transition-colors [-webkit-tap-highlight-color:transparent] active:bg-container-active focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-base"
              >
                <span aria-hidden="true" className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-secondary-text">
                  {t.orgTitle}
                  <InfoCircleIcon className="size-4 shrink-0 text-icon-inactive" />
                </span>
                <span aria-hidden="true" className="flex min-w-0 flex-1 text-primary-text">
                  <AutoMarqueeText text={workgroupLabel} />
                </span>
              </button>
            </dd>
          </div>
        )}
      </dl>

      {orgPath.length > 0 && (
        <Drawer
          className="km-mobile-sheet"
          visible={orgOpen}
          placement="bottom"
          size="auto"
          header={<h2 className="m-0 text-h6 font-semibold text-primary-text">{t.orgTitle}</h2>}
          closeBtn={<CloseMIcon className="size-6" />}
          footer={false}
          onClose={() => setOrgOpen(false)}
        >
          {/* 字段样式与「模块详情」面板（MobileLiveDataContent 的 ModuleDetailField）、设备档案的 FieldCard 一致：
              灰底圆角 6、上标签 12/20 Medium、下数值 14/22 次要文字色，卡片间距 8。
              只有「工作组」一级允许换行（面板就是为了看它的全文），其他级单行省略。 */}
          <dl className="m-0 flex flex-col gap-2 pb-6">
            {orgPath.map((value, index) => {
              const isWorkgroup = index === orgPath.length - 1;
              const label = t.orgLevels[index];
              return (
                <div key={index} className="flex min-w-0 flex-col gap-0.5 rounded-md bg-secondarycontainer px-3 py-1.5">
                  <dt className="truncate text-foot12 font-medium text-primary-text" title={label}>{label}</dt>
                  <dd className={cn("m-0 min-w-0 text-body text-secondary-text tabular-nums", isWorkgroup ? "[overflow-wrap:anywhere]" : "truncate")} title={value}>
                    {value}
                  </dd>
                </div>
              );
            })}
          </dl>
        </Drawer>
      )}
    </article>
  );
}
