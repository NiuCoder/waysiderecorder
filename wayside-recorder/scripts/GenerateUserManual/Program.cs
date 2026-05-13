using DocumentFormat.OpenXml;
using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Wordprocessing;

const string OutputPath = "docs/WaysideRecorder使用说明书.docx";
Directory.CreateDirectory(Path.GetDirectoryName(OutputPath)!);

if (File.Exists(OutputPath))
{
    File.Delete(OutputPath);
}

using var document = WordprocessingDocument.Create(OutputPath, WordprocessingDocumentType.Document);
var mainPart = document.AddMainDocumentPart();
mainPart.Document = new Document(new Body());

AddStyles(mainPart);
AddSettings(mainPart);

var body = mainPart.Document.Body!;
var sectionProperties = CreateSectionProperties(mainPart);

AddCover(body);
AddTocPlaceholder(body);
AddSection(body, "1. 文档说明", 1);
AddParagraph(body, "本文档是《轨旁电子单元日志分析工具（Wayside Recorder）》的用户使用说明书，适用于 Windows 版本 v1.0.0。说明书面向铁路信号维护、调试和数据分析人员，帮助用户完成日志文件导入、解析、筛选、详情查看和 CSV 导出。");
AddInfoTable(body, ["项目", "说明"], [
    ["软件名称", "轨旁电子单元日志分析工具 / Wayside Recorder"],
    ["版本", "1.0.0"],
    ["主要用途", "导入并解析轨旁电子单元二进制日志文件，提供本地查询、详情查看和 CSV 导出"],
    ["数据存储", "本机 SQLite 数据库，默认位于用户应用数据目录"],
    ["适用平台", "Windows 10 / Windows 11；开发环境可在 macOS 运行"]
]);

AddSection(body, "2. 安装与启动", 1);
AddSection(body, "2.1 Windows 安装包", 2);
AddNumberedList(body, [
    "获取安装包 Wayside Recorder Setup 1.0.0.exe。",
    "双击安装包，根据安装向导完成安装。",
    "安装完成后，可从桌面快捷方式或开始菜单启动应用。"
]);
AddSection(body, "2.2 Windows 便携版", 2);
AddNumberedList(body, [
    "获取便携版 Wayside Recorder 1.0.0.exe。",
    "将该文件放置到目标目录。",
    "双击 exe 即可启动，无需安装。"
]);
AddSection(body, "2.3 首次启动", 2);
AddParagraph(body, "首次启动时，应用会自动初始化本地数据库和默认协议配置。用户无需手动创建数据库。若启动失败，优先检查应用目录是否完整、当前用户是否具备写入应用数据目录的权限。");

AddSection(body, "3. 主界面说明", 1);
AddInfoTable(body, ["区域", "用途"], [
    ["顶部工具栏", "提供导入文件、批量导入和导出 CSV 操作入口"],
    ["筛选条件区", "按时间范围、设备 ID、消息类型、事件标识和 CRC 状态筛选日志"],
    ["已导入文件区", "显示已导入的日志文件，可选择文件或删除文件及其关联记录"],
    ["日志记录表格", "分页展示解析后的日志记录，支持按时间字段排序"],
    ["分页栏", "设置每页显示条数并切换页码"],
    ["状态栏", "显示当前操作状态、当前显示记录数量等信息"]
]);

AddSection(body, "4. 导入日志文件", 1);
AddSection(body, "4.1 单文件导入", 2);
AddNumberedList(body, [
    "点击顶部工具栏的“导入文件”按钮。",
    "在文件选择窗口中选择一个二进制日志文件。",
    "等待导入进度窗口完成解析。",
    "导入成功后，应用会刷新文件列表并显示该文件的日志记录。"
]);
AddSection(body, "4.2 批量导入", 2);
AddNumberedList(body, [
    "点击顶部工具栏的“批量导入”按钮。",
    "在文件选择窗口中选择多个日志文件。",
    "应用会逐个导入文件，并在完成后显示成功文件数和总记录数。"
]);
AddSection(body, "4.3 支持的文件类型", 2);
AddParagraph(body, "文件选择器默认支持 bin、log、dat、raw 等二进制日志文件扩展名，也可选择所有文件。实际能否解析成功取决于文件内容是否符合当前协议配置。");

AddSection(body, "5. 查询与筛选", 1);
AddInfoTable(body, ["筛选项", "说明"], [
    ["开始时间 / 结束时间", "限定日志时间范围，时间控件支持精确到秒"],
    ["设备 ID", "按设备 ID 精确查询，例如 0xDEADBEEF"],
    ["消息类型", "从消息类型字典中选择指定类型"],
    ["事件标识", "从事件标识字典中选择指定事件"],
    ["仅显示 CRC 校验失败", "只显示 CRC 校验未通过的记录"]
]);
AddParagraph(body, "设置筛选条件后点击“查询”。点击“重置”可清空筛选条件并重新加载记录。部分下拉或时间控件变更后会自动触发查询。");

AddSection(body, "6. 查看日志详情", 1);
AddNumberedList(body, [
    "在日志记录表格中双击任意记录。",
    "系统打开“日志记录详情”弹窗。",
    "详情中可查看记录 ID、帧序号、时间戳、设备 ID、消息类型、事件标识、帧长度、CRC 状态和数据载荷。",
    "数据载荷以十六进制和 ASCII 形式展示，便于定位异常字段。",
    "点击“复制十六进制”可将数据载荷复制到剪贴板。"
]);

AddSection(body, "7. 导出 CSV", 1);
AddNumberedList(body, [
    "根据需要先选择文件并设置筛选条件。",
    "点击顶部工具栏的“导出 CSV”。",
    "选择保存路径和文件名。",
    "应用会将当前文件与当前筛选条件下的记录导出为 CSV 文件。"
]);
AddParagraph(body, "导出的 CSV 使用 UTF-8 BOM 编码，便于在 Microsoft Excel 中直接打开并正确显示中文。");

AddSection(body, "8. 数据管理", 1);
AddSection(body, "8.1 删除单个文件", 2);
AddParagraph(body, "在“已导入文件”区域点击文件标签右侧的删除按钮，可删除该文件以及对应的全部日志记录。删除前系统会要求确认。");
AddSection(body, "8.2 清空数据库", 2);
AddParagraph(body, "通过应用菜单“工具 → 清空数据库”可以清空所有已导入文件和日志记录。该操作不可恢复，仅保留数据库表结构、字典和应用配置。");
AddWarning(body, "清空数据库前应确认已完成必要的数据导出或备份。");

AddSection(body, "9. 协议配置", 1);
AddParagraph(body, "当前版本不提供界面内配置管理入口。协议配置由应用随包携带，文件位于应用资源目录的 config/protocols/ 下。开发环境中，配置文件位于项目目录 config/protocols/ctcs-leu-v1.json。");
AddInfoTable(body, ["配置项", "用途"], [
    ["frame.syncBytes", "帧同步字，例如 0xAA55"],
    ["frame.lengthField", "帧长度字段的偏移、长度和大小端"],
    ["fields", "字段定义，包括字段名、偏移、长度、类型和枚举表"],
    ["crc", "CRC 类型、算法和长度"],
    ["enums", "消息类型、事件标识等枚举值显示名称"]
]);
AddParagraph(body, "修改协议配置后，应重新启动应用。若配置缺少帧结构、字段偏移错误或 CRC 参数错误，导入结果可能为空或显示 CRC 校验失败。");

AddSection(body, "10. 常见问题", 1);
AddInfoTable(body, ["问题", "处理建议"], [
    ["导入后没有记录", "检查日志文件是否包含正确同步字；确认协议配置中的帧长度字段是否正确"],
    ["时间显示不符合预期", "检查协议配置中的 timestamp 字段偏移、长度和 BCD 格式"],
    ["设备 ID 不正确", "检查 deviceId 字段的偏移和长度"],
    ["大量 CRC 失败", "确认 CRC 算法、长度、字节序及参与校验的数据范围是否与设备协议一致"],
    ["CSV 打开后中文乱码", "建议使用 Excel 直接打开导出的 CSV；导出文件已包含 UTF-8 BOM"],
    ["Mac 开发环境启动失败", "若刚执行过 Windows 打包，需要重新执行 npx electron-rebuild -f -w better-sqlite3，将原生模块恢复为 macOS 版本"]
]);

AddSection(body, "11. 快捷键", 1);
AddInfoTable(body, ["快捷键", "功能"], [
    ["Ctrl + O", "导入单个日志文件"],
    ["Ctrl + Shift + O", "批量导入日志文件"],
    ["Ctrl + E", "导出 CSV"],
    ["Ctrl + F", "聚焦设备 ID 筛选框"],
    ["Esc", "关闭当前弹窗"]
]);

AddSection(body, "12. 维护建议", 1);
AddBulletList(body, [
    "定期导出关键筛选结果，避免误删数据后无法恢复。",
    "升级应用前保留旧版本安装包和重要 CSV 导出文件。",
    "协议变更后先使用小样本日志验证解析结果，再批量导入生产日志。",
    "若需要排查导入问题，优先记录原始日志文件、协议配置文件和导入时间。"
]);

body.Append(sectionProperties);
mainPart.Document.Save();

Console.WriteLine($"Created {OutputPath}");

static void AddCover(Body body)
{
    AddParagraph(body, "轨旁电子单元日志分析工具", "Title");
    AddParagraph(body, "用户使用说明书", "Subtitle");
    AddParagraph(body, "Wayside Recorder v1.0.0", "MetaCenter");
    AddParagraph(body, "适用于 Windows 安装版与便携版", "MetaCenter");
    AddParagraph(body, "生成日期：2026-05-13", "MetaCenter");
    AddParagraph(body, "");
    AddParagraph(body, "本文档用于指导用户完成软件安装、日志导入、筛选查询、记录详情查看、CSV 导出以及日常维护操作。", "Abstract");
    AddPageBreak(body);
}

static void AddTocPlaceholder(Body body)
{
    AddSection(body, "目录", 1);
    var toc = new Paragraph();
    toc.Append(new Run(new FieldChar { FieldCharType = FieldCharValues.Begin }));
    toc.Append(new Run(new FieldCode(" TOC \\o \"1-3\" \\h \\z \\u ") { Space = SpaceProcessingModeValues.Preserve }));
    toc.Append(new Run(new FieldChar { FieldCharType = FieldCharValues.Separate }));
    toc.Append(new Run(new Text("打开文档后，在 Word 中右键此处并选择“更新域”以生成目录。")));
    toc.Append(new Run(new FieldChar { FieldCharType = FieldCharValues.End }));
    body.Append(toc);
    AddPageBreak(body);
}

static void AddSection(Body body, string text, int level)
{
    var style = level switch
    {
        1 => "Heading1",
        2 => "Heading2",
        _ => "Heading3"
    };
    AddParagraph(body, text, style);
}

static void AddParagraph(Body body, string text, string styleId = "Normal")
{
    var paragraph = new Paragraph(
        new ParagraphProperties(
            new ParagraphStyleId { Val = styleId },
            new AutoSpaceDE(),
            new AutoSpaceDN(),
            new Kinsoku(),
            new WordWrap()),
        new Run(new Text(text) { Space = SpaceProcessingModeValues.Preserve }));
    body.Append(paragraph);
}

static void AddWarning(Body body, string text)
{
    var paragraph = new Paragraph(
        new ParagraphProperties(
            new ParagraphStyleId { Val = "Warning" },
            new AutoSpaceDE(),
            new AutoSpaceDN()),
        new Run(
            new RunProperties(new Bold(), new Color { Val = "9C0006" }),
            new Text("注意：") { Space = SpaceProcessingModeValues.Preserve }),
        new Run(new Text(text) { Space = SpaceProcessingModeValues.Preserve }));
    body.Append(paragraph);
}

static void AddPageBreak(Body body)
{
    body.Append(new Paragraph(new Run(new Break { Type = BreakValues.Page })));
}

static void AddBulletList(Body body, string[] items)
{
    foreach (var item in items)
    {
        var paragraph = new Paragraph(
            new ParagraphProperties(
                new ParagraphStyleId { Val = "ListParagraph" },
                new Indentation { Left = "420", Hanging = "210" }),
            new Run(new Text("• ") { Space = SpaceProcessingModeValues.Preserve }),
            new Run(new Text(item) { Space = SpaceProcessingModeValues.Preserve }));
        body.Append(paragraph);
    }
}

static void AddNumberedList(Body body, string[] items)
{
    for (var i = 0; i < items.Length; i++)
    {
        var paragraph = new Paragraph(
            new ParagraphProperties(
                new ParagraphStyleId { Val = "ListParagraph" },
                new Indentation { Left = "520", Hanging = "260" }),
            new Run(new Text($"{i + 1}. ") { Space = SpaceProcessingModeValues.Preserve }),
            new Run(new Text(items[i]) { Space = SpaceProcessingModeValues.Preserve }));
        body.Append(paragraph);
    }
}

static void AddInfoTable(Body body, string[] headers, string[][] rows)
{
    var table = new Table();
    table.Append(new TableProperties(
        new TableWidth { Width = "5000", Type = TableWidthUnitValues.Pct },
        new TableBorders(
            new TopBorder { Val = BorderValues.Single, Size = 8, Color = "1F4E79" },
            new BottomBorder { Val = BorderValues.Single, Size = 8, Color = "1F4E79" },
            new InsideHorizontalBorder { Val = BorderValues.Single, Size = 4, Color = "D9EAF7" },
            new InsideVerticalBorder { Val = BorderValues.Single, Size = 4, Color = "D9EAF7" })));

    var grid = new TableGrid();
    var width = 9360 / headers.Length;
    foreach (var _ in headers)
    {
        grid.Append(new GridColumn { Width = width.ToString() });
    }
    table.Append(grid);

    var headerRow = new TableRow(new TableRowProperties(new TableHeader()));
    foreach (var header in headers)
    {
        headerRow.Append(CreateCell(header, true, "1F4E79"));
    }
    table.Append(headerRow);

    for (var i = 0; i < rows.Length; i++)
    {
        var row = new TableRow();
        var fill = i % 2 == 1 ? "F6FAFD" : null;
        foreach (var cell in rows[i])
        {
            row.Append(CreateCell(cell, false, fill));
        }
        table.Append(row);
    }

    body.Append(table);
    AddParagraph(body, "");
}

static TableCell CreateCell(string text, bool header, string? fill)
{
    var properties = new TableCellProperties(
        new TableCellMargin(
            new TopMargin { Width = "90", Type = TableWidthUnitValues.Dxa },
            new BottomMargin { Width = "90", Type = TableWidthUnitValues.Dxa },
            new LeftMargin { Width = "120", Type = TableWidthUnitValues.Dxa },
            new RightMargin { Width = "120", Type = TableWidthUnitValues.Dxa }));

    if (!string.IsNullOrWhiteSpace(fill))
    {
        properties.Append(new Shading { Val = ShadingPatternValues.Clear, Color = "auto", Fill = fill });
    }

    var runProperties = header
        ? new RunProperties(new Bold(), new Color { Val = "FFFFFF" }, new FontSize { Val = "21" })
        : new RunProperties(new FontSize { Val = "21" });

    var paragraph = new Paragraph(
        new ParagraphProperties(
            new ParagraphStyleId { Val = "TableText" },
            new Justification { Val = header ? JustificationValues.Center : JustificationValues.Left }),
        new Run(runProperties, new Text(text) { Space = SpaceProcessingModeValues.Preserve }));

    return new TableCell(properties, paragraph);
}

static SectionProperties CreateSectionProperties(MainDocumentPart mainPart)
{
    var sectionProperties = new SectionProperties();

    var headerPart = mainPart.AddNewPart<HeaderPart>();
    headerPart.Header = new Header(
        new Paragraph(
            new ParagraphProperties(new Justification { Val = JustificationValues.Right }),
            new Run(
                new RunProperties(new Color { Val = "666666" }, new FontSize { Val = "18" }),
                new Text("Wayside Recorder 使用说明书"))));
    headerPart.Header.Save();

    var footerPart = mainPart.AddNewPart<FooterPart>();
    var footerParagraph = new Paragraph(
        new ParagraphProperties(new Justification { Val = JustificationValues.Center }),
        new Run(new RunProperties(new Color { Val = "666666" }, new FontSize { Val = "18" }), new Text("第 ")));
    footerParagraph.Append(new Run(new FieldChar { FieldCharType = FieldCharValues.Begin }));
    footerParagraph.Append(new Run(new FieldCode(" PAGE ") { Space = SpaceProcessingModeValues.Preserve }));
    footerParagraph.Append(new Run(new FieldChar { FieldCharType = FieldCharValues.End }));
    footerParagraph.Append(new Run(new RunProperties(new Color { Val = "666666" }, new FontSize { Val = "18" }), new Text(" 页")));
    footerPart.Footer = new Footer(footerParagraph);
    footerPart.Footer.Save();

    sectionProperties.Append(new HeaderReference
    {
        Type = HeaderFooterValues.Default,
        Id = mainPart.GetIdOfPart(headerPart)
    });
    sectionProperties.Append(new FooterReference
    {
        Type = HeaderFooterValues.Default,
        Id = mainPart.GetIdOfPart(footerPart)
    });
    sectionProperties.Append(new PageSize { Width = 11906U, Height = 16838U });
    sectionProperties.Append(new PageMargin
    {
        Top = 1440,
        Right = 1440U,
        Bottom = 1440,
        Left = 1440U,
        Header = 720U,
        Footer = 720U,
        Gutter = 0U
    });

    return sectionProperties;
}

static void AddSettings(MainDocumentPart mainPart)
{
    var settingsPart = mainPart.AddNewPart<DocumentSettingsPart>();
    settingsPart.Settings = new Settings(
        new UpdateFieldsOnOpen { Val = true },
        new DisplayBackgroundShape(),
        new Compatibility());
    settingsPart.Settings.Save();
}

static void AddStyles(MainDocumentPart mainPart)
{
    var stylesPart = mainPart.AddNewPart<StyleDefinitionsPart>();
    var styles = new Styles();

    styles.Append(new DocDefaults(
        new RunPropertiesDefault(
            new RunPropertiesBaseStyle(
                new RunFonts { Ascii = "Aptos", HighAnsi = "Aptos", EastAsia = "Microsoft YaHei", ComplexScript = "Arial" },
                new FontSize { Val = "22" },
                new FontSizeComplexScript { Val = "22" })),
        new ParagraphPropertiesDefault(
            new ParagraphPropertiesBaseStyle(
                new SpacingBetweenLines { After = "140", Line = "276", LineRule = LineSpacingRuleValues.Auto }))));

    styles.Append(CreateParagraphStyle("Normal", "Normal", 22, "333333", false, null, 0, 140));
    styles.Append(CreateParagraphStyle("Title", "标题", 34, "1F4E79", true, JustificationValues.Center, 0, 280));
    styles.Append(CreateParagraphStyle("Subtitle", "副标题", 24, "5A5A5A", false, JustificationValues.Center, 0, 180));
    styles.Append(CreateParagraphStyle("MetaCenter", "封面信息", 20, "666666", false, JustificationValues.Center, 0, 100));
    styles.Append(CreateParagraphStyle("Abstract", "摘要", 22, "333333", false, null, 120, 160));
    styles.Append(CreateHeadingStyle("Heading1", "标题 1", 28, "1F4E79", 0, 420, 160));
    styles.Append(CreateHeadingStyle("Heading2", "标题 2", 24, "2E75B6", 1, 300, 120));
    styles.Append(CreateHeadingStyle("Heading3", "标题 3", 22, "333333", 2, 220, 80));
    styles.Append(CreateParagraphStyle("ListParagraph", "列表段落", 22, "333333", false, null, 0, 80));
    styles.Append(CreateParagraphStyle("TableText", "表格文本", 21, "333333", false, null, 0, 0));
    styles.Append(CreateParagraphStyle("Warning", "警告", 22, "9C0006", false, null, 120, 160));
    styles.Append(CreateParagraphStyle("TOCHeading", "目录标题", 28, "1F4E79", true, null, 360, 160));

    stylesPart.Styles = styles;
    stylesPart.Styles.Save();
}

static Style CreateHeadingStyle(string id, string name, int size, string color, int outlineLevel, int before, int after)
{
    return new Style(
        new StyleName { Val = name },
        new BasedOn { Val = "Normal" },
        new NextParagraphStyle { Val = "Normal" },
        new PrimaryStyle(),
        new StyleParagraphProperties(
            new KeepNext(),
            new KeepLines(),
            new SpacingBetweenLines { Before = before.ToString(), After = after.ToString() },
            new OutlineLevel { Val = outlineLevel }),
        new StyleRunProperties(
            new RunFonts { Ascii = "Aptos Display", HighAnsi = "Aptos Display", EastAsia = "Microsoft YaHei", ComplexScript = "Arial" },
            new Bold(),
            new Color { Val = color },
            new FontSize { Val = size.ToString() },
            new FontSizeComplexScript { Val = size.ToString() }))
    { Type = StyleValues.Paragraph, StyleId = id };
}

static Style CreateParagraphStyle(string id, string name, int size, string color, bool bold, JustificationValues? justification, int before, int after)
{
    var paragraphProperties = new StyleParagraphProperties(
        new SpacingBetweenLines { Before = before.ToString(), After = after.ToString(), Line = "276", LineRule = LineSpacingRuleValues.Auto });
    if (justification.HasValue)
    {
        paragraphProperties.Append(new Justification { Val = justification.Value });
    }

    var runProperties = new StyleRunProperties(
        new RunFonts { Ascii = "Aptos", HighAnsi = "Aptos", EastAsia = "Microsoft YaHei", ComplexScript = "Arial" },
        new Color { Val = color },
        new FontSize { Val = size.ToString() },
        new FontSizeComplexScript { Val = size.ToString() });
    if (bold)
    {
        runProperties.Append(new Bold());
    }

    return new Style(
        new StyleName { Val = name },
        new BasedOn { Val = "Normal" },
        paragraphProperties,
        runProperties)
    { Type = StyleValues.Paragraph, StyleId = id };
}
