import { useMemo, useState } from "react";
import type { AppEdition } from "../../data/accounts";
import { MessagePlugin, Select } from "tdesign-react";
import emptyIllustration from "../../../imports/MainContent/a61db6f0d80700688e3c9c49f1c3d1437e8f0bd9.png";
import {
  CONTROLLER_OPTIONS,
  type DeviceFilterKey,
  type DeviceFilters,
  type OverviewDevice,
  type OverviewProject,
} from "../../data/deviceOverview";
import { ImageWithFallback } from "../figma/ImageWithFallback";
import { ChevronDownCircleIcon } from "../icons/chevron-down-circle";
import { IoTListPageTemplate, type IoTFilterField, type IoTTableColumn } from "../templates/iot-list-page";
import { deviceCopy, type DeviceCopy, type Language } from "./copy";
import { DeviceStatus, deviceKindLabel, yesNo } from "./shared";

/**
 * 设备筛选（Figma IOT Delivery 8463:34559「设备筛选增加设备导出按钮」）。
 *
 * 由设备总览的「设备筛选」按钮进入，结果限定在总览已应用的数据范围内；
 * 返回总览走顶栏的页面导航控件（返回 / 前进 / 刷新），页面内不放面包屑。
 * 骨架用 IoT 列表页模板：标题行右侧「导出设备数据 / 重置 / 查询」，
 * 下拉筛选（通力 13 个，仟帆 5 个）用模板的 normal 筛选模式：每项带名称，超过 4 项默认只显示前 4 项，点「展开筛选」显示其余。
 * 进入时直接列出数据范围内的所有设备，点「查询」按条件筛选；无结果时展示空态。
 */

export type DeviceResultRow = OverviewDevice & { project?: OverviewProject; /** 所属租户（仅仟帆） */ tenant?: string };

/**
 * 结果表格的行：嵌套模式下主梯为父行（childCount = 副梯台数），展开后副梯作为子行紧跟在下面，与主行共用表头。
 */
type TableRow = DeviceResultRow & { nest?: "parent" | "child"; childCount?: number };

/** 设备编号前的「主 / 副」标签：与编号同色，描边 stroke、白底，12/20。 */
function GroupRoleBadge({ role, language }: { role: "main" | "sub"; language: Language }) {
  const isMain = role === "main";
  return (
    <span className="mr-1.5 inline-flex h-5 shrink-0 items-center rounded-xs border border-stroke bg-container px-1 align-middle text-foot12 font-medium text-primary-text">
      <span aria-hidden="true">{isMain ? (language === "cn" ? "主" : "Main") : language === "cn" ? "副" : "Sub"}</span>
      <span className="sr-only">{isMain ? (language === "cn" ? "主梯" : "Main elevator") : language === "cn" ? "副梯" : "Sub elevator"}</span>
    </span>
  );
}

const PAGE_SIZE = 10;

export function filterOptions(t: DeviceCopy): Record<DeviceFilterKey, { label: string; value: string }[]> {
  const o = t.options;
  return {
    kind: [
      { label: o.elevator, value: "elevator" },
      { label: o.escalator, value: "escalator" },
    ],
    group: [
      { label: o.groupYes, value: "yes" },
      { label: o.groupNo, value: "no" },
    ],
    controller: CONTROLLER_OPTIONS.map((value) => ({ label: value, value })),
    claim: [
      { label: o.claimed, value: "yes" },
      { label: o.unclaimed, value: "no" },
    ],
    schedule: [
      { label: o.scheduled, value: "yes" },
      { label: o.unscheduled, value: "no" },
    ],
    steward: [
      { label: o.steward, value: "yes" },
      { label: o.nonSteward, value: "no" },
    ],
    status: [
      { label: o.online, value: "online" },
      { label: o.disconnected, value: "disconnected" },
      { label: o.offline, value: "offline" },
      { label: o.offline15, value: "offline15" },
    ],
    dispatch: [
      { label: o.dispatch, value: "yes" },
      { label: o.noDispatch, value: "no" },
    ],
    ownership: [
      { label: o.companyOwned, value: "company" },
      { label: o.customerOwned, value: "customer" },
    ],
    contract: [
      { label: o.contractValid, value: "yes" },
      { label: o.contractInvalid, value: "no" },
    ],
    contractType: [
      { label: "LIS", value: "LIS" },
      { label: "LIFS", value: "LIFS" },
    ],
    expiring: [
      { label: o.allContracts, value: "all" },
      { label: o.within30, value: "within30" },
    ],
    agreement: [
      { label: o.withAgreement, value: "yes" },
      { label: o.withoutAgreement, value: "no" },
    ],
  };
}

/** 设计稿顺序：4 列 × 3 行；「组梯」为后加条件，排在设备类型后面（共 13 个）。 */
export const FILTER_ORDER: DeviceFilterKey[] = [
  "kind",
  "group",
  "controller",
  "claim",
  "schedule",
  "steward",
  "status",
  "dispatch",
  "ownership",
  "contract",
  "contractType",
  "expiring",
  "agreement",
];

/** 仟帆保留 5 个筛选条件：设备类型、组梯、控制器类型、云管家设备（云管家设备 / 非云管家设备）、在线状态。 */
export const QIANFAN_FILTER_ORDER: DeviceFilterKey[] = ["kind", "group", "controller", "steward", "status"];

/** 设备筛选页与设备查询共用同一套筛选条件：仟帆 5 个，通力 13 个（含后加的「组梯」）。 */
export const getFilterOrder = (edition: AppEdition): DeviceFilterKey[] => (edition === "qianfan" ? QIANFAN_FILTER_ORDER : FILTER_ORDER);

/** 导出 CSV：带 BOM，Excel 直接打开中文不乱码。 */
function exportCsv(rows: DeviceResultRow[], t: DeviceCopy, edition: AppEdition) {
  // 导出列与页面表格一致：仟帆多「云管家编号 / 所属租户」，少「云管家设备 / 派单 / 维保合同 / 协议」
  const header =
    edition === "qianfan"
      ? [t.columns.id, t.columns.stewardCode, t.columns.name, t.columns.project, t.columns.address, t.columns.tenant, t.columns.kind, t.columns.controller, t.columns.status]
      : [t.columns.id, t.columns.name, t.columns.project, t.columns.address, t.columns.kind, t.columns.controller, t.columns.steward, t.columns.status, t.columns.dispatch, t.columns.contract, t.columns.agreement];
  const body = rows.map((row) =>
    edition === "qianfan"
      ? [
          row.id,
          row.stewardCode ?? "-",
          row.name,
          row.project?.name ?? "",
          row.project?.address ?? "",
          row.tenant ?? "",
          deviceKindLabel(row, t),
          row.controller,
          t.options[row.status],
        ]
      : [
          row.id,
          row.name,
          row.project?.name ?? "",
          row.project?.address ?? "",
          deviceKindLabel(row, t),
          row.controller,
          yesNo(row.steward, t),
          t.options[row.status],
          yesNo(row.isnDispatch, t),
          row.contractValid ? t.valid : t.invalid,
          yesNo(row.agreement, t),
        ],
  );
  const escape = (value: string) => (/[",\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value);
  const csv = [header, ...body].map((line) => line.map(escape).join(",")).join("\n");
  const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const now = new Date();
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
  const link = document.createElement("a");
  link.href = url;
  link.download = `${t.title}_${stamp}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export function DeviceFilterView({
  language,
  edition,
  filters,
  onFiltersChange,
  results,
  loading = false,
  onQuery,
  onReset,
}: {
  language: Language;
  edition: AppEdition;
  filters: DeviceFilters;
  onFiltersChange: (filters: DeviceFilters) => void;
  results: DeviceResultRow[];
  /** 顶栏「刷新」时的短暂加载态，保留当前结果并覆盖表格 */
  loading?: boolean;
  onQuery: () => void;
  onReset: () => void;
}) {
  const t = deviceCopy[language];
  const options = filterOptions(t);
  const [page, setPage] = useState(1);
  // 嵌套模式：结果全部是组梯（筛选「组梯 = 是」）时，主梯一行、副梯收在主梯下面，点主梯行首的展开按钮显示
  const nested = results.length > 0 && results.every((row) => row.group);
  const items = useMemo(() => {
    if (!nested) return results.map((row) => ({ parent: row as TableRow, children: [] as TableRow[] }));
    const byGroup = new Map<string, DeviceResultRow[]>();
    for (const row of results) {
      const list = byGroup.get(row.group!.id) ?? [];
      list.push(row);
      byGroup.set(row.group!.id, list);
    }
    // 主梯作父行；该组主梯被其他条件筛掉时，取组内第一台作父行
    return [...byGroup.values()].map((list) => {
      const parent = list.find((row) => row.group?.role === "main") ?? list[0];
      const children = list.filter((row) => row !== parent).map((row) => ({ ...row, nest: "child" as const }));
      return { parent: { ...parent, nest: "parent" as const, childCount: children.length }, children };
    });
  }, [nested, results]);
  const [expandedIds, setExpandedIds] = useState<string[]>([]);
  const toggleExpanded = (id: string) => setExpandedIds((ids) => (ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]));
  // 分页按父行计（一组组梯算一条）
  const pageItems = items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const pageRows: TableRow[] = pageItems.flatMap(({ parent, children }) => (expandedIds.includes(parent.id) ? [parent, ...children] : [parent]));

  const isQianfan = edition === "qianfan";
  const idColumn: IoTTableColumn<DeviceResultRow> = {
    id: "id",
    title: t.columns.id,
    // 「主 / 副」标签 + 8 位编号；子行与主行左对齐
    width: 152,
    render: (row) => (
      <span className="inline-flex items-center">
        {row.group && <GroupRoleBadge role={row.group.role} language={language} />}
        <span className="tabular-nums">{row.id}</span>
      </span>
    ),
  };
  const nameColumn: IoTTableColumn<DeviceResultRow> = { id: "name", title: t.columns.name, width: 168, render: (row) => row.name };
  const projectColumn: IoTTableColumn<DeviceResultRow> = { id: "project", title: t.columns.project, width: 156, render: (row) => row.project?.name ?? "-" };
  const addressColumn: IoTTableColumn<DeviceResultRow> = { id: "address", title: t.columns.address, width: 196, render: (row) => row.project?.address ?? "-" };
  const kindColumn: IoTTableColumn<DeviceResultRow> = { id: "kind", title: t.columns.kind, width: 96, render: (row) => deviceKindLabel(row, t) };
  const controllerColumn: IoTTableColumn<DeviceResultRow> = { id: "controller", title: t.columns.controller, width: 112, render: (row) => row.controller };
  const statusColumn: IoTTableColumn<DeviceResultRow> = { id: "status", title: t.columns.status, width: 112, ellipsis: false, render: (row) => <DeviceStatus device={row} t={t} /> };
  // 仟帆：设备编号 → 云管家编号 → 设备名称 → 项目名称 → 项目地址 → 所属租户 → 设备类型 → 控制器类型 → 云管家状态
  // （去掉云管家设备 / 云管家派单 / 维保合同 / 云管家协议）
  const columns: IoTTableColumn<DeviceResultRow>[] = isQianfan
    ? [
        idColumn,
        { id: "stewardCode", title: t.columns.stewardCode, width: 152, render: (row) => <span className="tabular-nums">{row.stewardCode ?? "-"}</span> },
        nameColumn,
        projectColumn,
        addressColumn,
        { id: "tenant", title: t.columns.tenant, width: 140, render: (row) => row.tenant ?? "-" },
        kindColumn,
        controllerColumn,
        statusColumn,
      ]
    : [
        idColumn,
        nameColumn,
        projectColumn,
        addressColumn,
        kindColumn,
        controllerColumn,
        { id: "steward", title: t.columns.steward, width: 112, render: (row) => yesNo(row.steward, t) },
        statusColumn,
        { id: "dispatch", title: t.columns.dispatch, width: 112, render: (row) => yesNo(row.isnDispatch, t) },
        { id: "contract", title: t.columns.contract, width: 96, render: (row) => (row.contractValid ? t.valid : t.invalid) },
        { id: "agreement", title: t.columns.agreement, width: 112, render: (row) => yesNo(row.agreement, t) },
      ];

  // 嵌套模式：表格最前面加展开列（同设备总览项目列表），只在有副梯的父行显示按钮
  const expandColumn: IoTTableColumn<DeviceResultRow> = {
    id: "expand",
    title: <span className="sr-only">{language === "cn" ? "展开" : "Expand"}</span>,
    width: 48,
    ellipsis: false,
    render: (row) => {
      const tableRow = row as TableRow;
      if (tableRow.nest !== "parent" || !tableRow.childCount) return null;
      const open = expandedIds.includes(row.id);
      const label =
        language === "cn"
          ? `${open ? "收起" : "展开"} ${row.name} 的 ${tableRow.childCount} 台副梯`
          : `${open ? "Collapse" : "Expand"} ${tableRow.childCount} sub elevators of ${row.name}`;
      return (
        <button
          type="button"
          aria-expanded={open}
          aria-label={label}
          onClick={() => toggleExpanded(row.id)}
          className={`flex size-6 cursor-pointer items-center justify-center rounded-sm border-0 bg-transparent transition-colors hover:bg-container-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-base ${open ? "text-link" : "text-icon-inactive"}`}
        >
          <ChevronDownCircleIcon className={`size-4 transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} />
        </button>
      );
    },
  };
  const tableColumns = nested ? [expandColumn, ...columns] : columns;

  const emptyState = (
    <div className="flex flex-col items-center justify-center py-16">
      <ImageWithFallback src={emptyIllustration} alt="" className="mb-[-8px] size-[200px] object-cover" />
      <div className="flex flex-col items-center gap-2 whitespace-nowrap">
        <p className="text-h7 font-semibold text-primary-text">{t.noResultTitle}</p>
        <p className="text-foot12 text-secondary-text">{t.noResultHint}</p>
      </div>
    </div>
  );

  // 筛选字段交给模板的 normal 模式：每项带标签；超过 4 项时默认只显示前 4 项，点「展开筛选」显示其余（通力 13 项，仟帆 5 项）。
  // 模板的字段值是单个字符串，这里是多选，所以 render 里自己接 filters，value / onChange 只是占位。
  const filterFields: IoTFilterField[] = getFilterOrder(edition).map((key) => ({
    id: key,
    label: t.filters[key],
    value: filters[key].join(","),
    onChange: () => {},
    render: ({ id }) => (
      // 多选：选中项折叠成「首项 +N」，保持 32px 单行高度，与同行其他下拉对齐
      <Select
        id={id}
        size="medium"
        multiple
        minCollapsedNum={1}
        clearable
        value={filters[key]}
        placeholder={t.filters[key]}
        options={options[key]}
        onChange={(next) => onFiltersChange({ ...filters, [key]: (Array.isArray(next) ? next : []).map(String) })}
      />
    ),
  }));
  return (
    <div className="flex min-h-full w-full min-w-0 flex-1 flex-col">
      <IoTListPageTemplate<DeviceResultRow>
        title={t.title}
        loading={loading}
        loadingMode="overlay"
        // 没有筛选结果时白色卡片撑满剩余高度（底边落在页面底部、版权信息之上）；有结果时随内容变高，
        // 分页下方只留标准底部间距，通力 / 仟帆一致
        fillHeight={pageRows.length === 0}
        filterMode="normal"
        filters={filterFields}
        embeddedFilterLabels={{ expand: t.expandFilter, collapse: t.collapseFilter }}
        actions={[
          {
            id: "export",
            label: t.export,
            onClick: () => {
              if (results.length === 0) {
                MessagePlugin.warning(t.exportEmpty, 3000);
                return;
              }
              exportCsv(results, t, edition);
              MessagePlugin.success(t.exported(results.length), 3000);
            },
          },
          {
            id: "reset",
            label: t.reset,
            onClick: () => {
              setPage(1);
              onReset();
            },
          },
          {
            id: "query",
            label: t.query,
            theme: "primary",
            onClick: () => {
              setPage(1);
              onQuery();
            },
          },
        ]}
        columns={tableColumns}
        rows={pageRows}
        getRowKey={(row) => row.id}
        // 子行（副梯）：文字与主行一致（14/22），行高从 54 收到 46（TDesign Table medium 档），浅灰底；共用主表头
        getRowClassName={(row) => ((row as TableRow).nest === "child" ? "!h-[46px] [&>td]:!bg-secondarycontainer [&>td]:!py-1" : undefined)}
        hideTableWhenEmpty
        emptyContent={emptyState}
        tableCaption={t.caption}
        minTableWidth={(isQianfan ? 1252 : 1384) + (nested ? 48 : 0) + 48}
        compactCells
        pagination={
          items.length > 0
            ? {
                current: page,
                pageSize: PAGE_SIZE,
                total: items.length,
                totalContent: t.total(items.length),
                showJumper: true,
                onChange: (current) => setPage(current),
              }
            : undefined
        }
      />
    </div>
  );
}
