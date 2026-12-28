import SwiftUI
import WidgetKit

// The Hijri date, prayer times and next reminders. The app prepares all texts
// (src/utils/widgetData.js); this file only picks what is current.

struct WidgetData: Decodable {
    struct Prayer: Decodable {
        let name: String
        let at: Double
        let time: String
        var date: Date { Date(timeIntervalSince1970: at / 1000) }
    }
    struct Day: Decodable {
        let date: String
        let hijri: String
        let gregorian: String
        let prayers: [Prayer]
        let arcs: [Arc]?
        let forbidden: [Arc]?
    }
    /// When a prayer can be prayed, or prayer is forbidden, on the round clock.
    struct Arc: Decodable {
        let from: Double
        let to: Double
    }
    struct Reminder: Decodable {
        let title: String
        let detail: String
        let at: Double
        var date: Date { Date(timeIntervalSince1970: at / 1000) }
    }
    struct Labels: Decodable {
        let next, reminders, noReminders, chooseCity, open: String
        // Missing until the updated app has been opened once.
        let now, remaining: String?
    }

    let language: String
    let rtl: Bool
    let city: String
    /// "next" when the clock should always count down to the next prayer.
    let clock: String?
    let days: [Day]
    let reminders: [Reminder]
    let labels: Labels

    static func load() -> WidgetData? {
        guard let text = UserDefaults(suiteName: "group.com.msabbirhossen.lifeos")?.string(forKey: "widget") else { return nil }
        return try? JSONDecoder().decode(WidgetData.self, from: Data(text.utf8))
    }

    func today(_ now: Date) -> Day? {
        let c = Calendar(identifier: .gregorian).dateComponents([.year, .month, .day], from: now)
        let date = String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
        return days.first { $0.date == date }
    }

    /// The prayer whose time it is, and when that ends; nil between prayers.
    /// Isha can last past 12 am, so every day is checked.
    func current(_ now: Date) -> (prayer: Prayer, until: Date)? {
        let time = now.timeIntervalSince1970 * 1000
        for day in days {
            for (prayer, arc) in zip(day.prayers, day.arcs ?? []) where arc.from <= time && time < arc.to {
                return (prayer, Date(timeIntervalSince1970: arc.to / 1000))
            }
        }
        return nil
    }

    /// The next prayer and the prayers of its day (tomorrow's after Isha).
    func next(_ now: Date) -> (prayer: Prayer, day: Day)? {
        for day in days {
            if let prayer = day.prayers.first(where: { $0.date > now }) { return (prayer, day) }
        }
        return nil
    }
}

struct LifeEntry: TimelineEntry {
    let date: Date
    let data: WidgetData?
}

struct LifeProvider: TimelineProvider {
    func placeholder(in context: Context) -> LifeEntry { LifeEntry(date: Date(), data: WidgetData.load()) }

    func getSnapshot(in context: Context, completion: @escaping (LifeEntry) -> Void) {
        completion(placeholder(in: context))
    }

    // One entry for every moment in the next two days when something changes:
    // a prayer or reminder passes, or a new day starts.
    func getTimeline(in context: Context, completion: @escaping (Timeline<LifeEntry>) -> Void) {
        let now = Date()
        let data = WidgetData.load()
        let calendar = Calendar.current
        let end = calendar.date(byAdding: .day, value: 2, to: calendar.startOfDay(for: now)) ?? now.addingTimeInterval(172_800)
        var moments: Set<Date> = [now, end]
        if let midnight = calendar.date(byAdding: .day, value: 1, to: calendar.startOfDay(for: now)) { moments.insert(midnight) }
        data?.days.flatMap(\.prayers).forEach { moments.insert($0.date) }
        data?.reminders.forEach { moments.insert($0.date) }
        let entries = moments.filter { $0 >= now && $0 <= end }.sorted().map { LifeEntry(date: $0, data: data) }
        completion(Timeline(entries: entries, policy: .atEnd))
    }
}

private extension Color {
    static let accent = Color("WidgetAccent")
}

struct LifeWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: LifeEntry

    var body: some View {
        if let data = entry.data, let today = data.today(entry.date) {
            content(data, today)
                .environment(\.layoutDirection, data.rtl ? .rightToLeft : .leftToRight)
                .environment(\.locale, Locale(identifier: data.language))
        } else {
            Text(entry.data?.labels.open ?? setupText)
                .font(.footnote.weight(.semibold))
                .multilineTextAlignment(.center)
        }
    }

    @ViewBuilder
    private func content(_ data: WidgetData, _ today: WidgetData.Day) -> some View {
        switch family {
        case .accessoryRectangular: lockScreen(data, today)
        case .systemMedium: medium(data, today)
        default: large(data, today)
        }
    }

    /// The next reminders; one that repeats is listed once.
    private func upcoming(_ data: WidgetData, _ count: Int) -> [WidgetData.Reminder] {
        var titles = Set<String>()
        return Array(data.reminders.filter { $0.date > entry.date && titles.insert($0.title).inserted }.prefix(count))
    }

    private func lockScreen(_ data: WidgetData, _ today: WidgetData.Day) -> some View {
        VStack(alignment: .leading, spacing: 1) {
            Text(today.hijri).font(.caption.weight(.semibold))
            if let next = data.next(entry.date) {
                Text("\(next.prayer.name) \(next.prayer.time)").font(.headline)
            }
            if let reminder = upcoming(data, 1).first {
                Text(reminder.title).font(.caption)
            }
        }
        .lineLimit(1)
        .minimumScaleFactor(0.8)
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func medium(_ data: WidgetData, _ today: WidgetData.Day) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            header(data, today)
            prayerRow(data)
            Spacer(minLength: 0)
            reminders(data, 1)
        }
    }

    private func large(_ data: WidgetData, _ today: WidgetData.Day) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            header(data, today)
            prayerRow(data)
            Divider()
            Text(data.labels.reminders).font(.subheadline.weight(.bold))
            reminders(data, 4)
            Spacer(minLength: 0)
        }
    }

    private func header(_ data: WidgetData, _ today: WidgetData.Day) -> some View {
        HStack(alignment: .top) {
            VStack(alignment: .leading, spacing: 1) {
                Text(today.hijri).font(.headline)
                Text([today.gregorian, data.city].filter { !$0.isEmpty }.joined(separator: " · "))
                    .font(.caption).foregroundStyle(.secondary)
            }
            Spacer(minLength: 8)
            if let next = data.next(entry.date) {
                VStack(alignment: .trailing, spacing: 1) {
                    Text("\(next.prayer.name) \(next.prayer.time)").font(.headline).foregroundColor(.accent)
                    countdown(to: next.prayer.date).font(.caption).foregroundStyle(.secondary)
                        .multilineTextAlignment(.trailing)
                }
            }
        }
        .lineLimit(1)
        .minimumScaleFactor(0.7)
    }

    private func countdown(to date: Date) -> Text {
        Text(timerInterval: entry.date...max(entry.date, date), countsDown: true).monospacedDigit()
    }

    @ViewBuilder
    private func prayerRow(_ data: WidgetData) -> some View {
        if let next = data.next(entry.date) {
            HStack(spacing: 4) {
                ForEach(next.day.prayers, id: \.at) { prayer in
                    let isNext = prayer.at == next.prayer.at
                    VStack(spacing: 2) {
                        Text(prayer.name).font(.caption2.weight(.semibold))
                        Text(prayer.time).font(.caption2.weight(.bold))
                    }
                    .lineLimit(1)
                    .minimumScaleFactor(0.6)
                    .padding(.vertical, 6)
                    .padding(.horizontal, 2)
                    .frame(maxWidth: .infinity)
                    .foregroundColor(isNext ? .white : .primary)
                    .background(isNext ? Color("WidgetHighlight") : Color.primary.opacity(0.07), in: RoundedRectangle(cornerRadius: 10))
                }
            }
        } else {
            Text(data.city.isEmpty ? data.labels.chooseCity : data.labels.open).font(.footnote)
        }
    }

    @ViewBuilder
    private func reminders(_ data: WidgetData, _ count: Int) -> some View {
        let list = upcoming(data, count)
        if list.isEmpty {
            Text(data.labels.noReminders).font(.footnote).foregroundStyle(.secondary)
        }
        ForEach(Array(list.enumerated()), id: \.offset) { _, reminder in
            HStack(spacing: 8) {
                Image(systemName: "bell.fill").font(.caption2).foregroundColor(.accent)
                Text(reminder.title).font(.footnote.weight(.semibold))
                Spacer(minLength: 4)
                Text(reminder.detail).font(.caption).foregroundStyle(.secondary).layoutPriority(1)
            }
            .lineLimit(1)
        }
    }
}

private extension View {
    @ViewBuilder
    func widgetSurface() -> some View {
        if #available(iOSApplicationExtension 17.0, *) {
            containerBackground(for: .widget) { Color("WidgetBackground") }
        } else {
            padding().frame(maxWidth: .infinity, maxHeight: .infinity).background(Color("WidgetBackground"))
        }
    }
}

@main
struct LifeWidgets: WidgetBundle {
    var body: some Widget {
        PrayerClock()
        PrayerCountdown()
        LifeWidget()
    }
}

/// For the texts shown before the app has written its own, in the app's language.
func inPhoneLanguage(_ en: String, bn: String, ar: String) -> String {
    let language = Locale.preferredLanguages.first ?? "en"
    return language.hasPrefix("bn") ? bn : language.hasPrefix("ar") ? ar : en
}

let setupText = inPhoneLanguage("Open Life OS to set up this widget", bn: "উইজেটটি চালু করতে লাইফ ওএস খুলুন", ar: "افتح لايف أو إس لإعداد هذه الأداة")

struct LifeWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "LifeWidget", provider: LifeProvider()) { entry in
            LifeWidgetView(entry: entry).widgetSurface()
        }
        .configurationDisplayName(inPhoneLanguage("Life OS", bn: "লাইফ ওএস", ar: "لايف أو إس"))
        .description(inPhoneLanguage("Hijri date, prayer times and reminders.", bn: "হিজরি তারিখ, সালাতের সময় ও রিমাইন্ডার।", ar: "التاريخ الهجري ومواقيت الصلاة والتذكيرات."))
        .supportedFamilies([.systemMedium, .systemLarge, .accessoryRectangular])
    }
}
