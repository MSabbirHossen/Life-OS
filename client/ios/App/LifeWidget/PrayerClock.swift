import SwiftUI
import WidgetKit

/// The small round clock: the time left for the current prayer (between prayers,
/// or when chosen in the app: until the next one), inside a 24-hour ring (midnight at the top) with an arc for each prayer's time and the
/// forbidden times in red.
struct PrayerClock: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "PrayerClock", provider: ClockProvider()) { entry in
            PrayerClockView(entry: entry).clockSurface()
        }
        .configurationDisplayName(inPhoneLanguage("Prayer clock", bn: "সালাতের ঘড়ি", ar: "ساعة الصلاة"))
        .description(inPhoneLanguage("Time left for the current prayer.", bn: "এই ওয়াক্তের বাকি সময়।", ar: "الوقت المتبقي للصلاة الحالية."))
        .supportedFamilies([.systemSmall])
        .contentMarginsDisabled()
    }
}

struct ClockProvider: TimelineProvider {
    func placeholder(in context: Context) -> LifeEntry { LifeEntry(date: Date(), data: WidgetData.load()) }

    func getSnapshot(in context: Context, completion: @escaping (LifeEntry) -> Void) {
        completion(placeholder(in: context))
    }

    // The hand moves every 10 minutes and when a forbidden time starts or ends,
    // and the text when a prayer's time starts or ends; the countdown runs by itself.
    func getTimeline(in context: Context, completion: @escaping (Timeline<LifeEntry>) -> Void) {
        let now = Date()
        let end = now.addingTimeInterval(12 * 3600)
        let data = WidgetData.load()
        var moments = Set(stride(from: 0.0, through: 12 * 3600, by: 600).map { now.addingTimeInterval($0) })
        data?.days.flatMap(\.prayers).forEach { if $0.date > now && $0.date < end { moments.insert($0.date) } }
        data?.days.flatMap { ($0.arcs ?? []) + ($0.forbidden ?? []) }.flatMap { [$0.from, $0.to] }.forEach {
            let date = Date(timeIntervalSince1970: $0 / 1000)
            if date > now && date < end { moments.insert(date) }
        }
        completion(Timeline(entries: moments.sorted().map { LifeEntry(date: $0, data: data) }, policy: .atEnd))
    }
}

struct PrayerClockView: View {
    let entry: LifeEntry

    var body: some View {
        if let data = entry.data, let next = data.next(entry.date), let today = data.today(entry.date), let arcs = today.arcs {
            GeometryReader { geo in
                let side = min(geo.size.width, geo.size.height)
                ZStack {
                    Canvas { context, size in draw(&context, size, arcs, today.forbidden ?? [], next.prayer.at) }
                    center(data, data.clock == "next" ? nil : data.current(entry.date), next.prayer, side)
                }
            }
            .environment(\.layoutDirection, .leftToRight)
            .environment(\.locale, Locale(identifier: data.language))
        } else {
            Text(message).font(.footnote.weight(.semibold)).multilineTextAlignment(.center).padding()
        }
    }

    private var message: String {
        guard let data = entry.data else { return setupText }
        return data.city.isEmpty ? data.labels.chooseCity : data.labels.open
    }

    private func center(_ data: WidgetData, _ current: (prayer: WidgetData.Prayer, until: Date)?, _ next: WidgetData.Prayer, _ side: CGFloat) -> some View {
        let name = current?.prayer.name ?? next.name
        let until = current?.until ?? next.date
        let heading = current == nil ? data.labels.next : data.labels.now ?? ""
        let note = current == nil ? next.time : data.labels.remaining ?? ""
        return VStack(spacing: side * 0.004) {
            Text(heading).font(.system(size: side * 0.06, weight: .semibold, design: .rounded)).foregroundColor(.secondary)
            Text(name).font(.system(size: side * 0.1, weight: .bold, design: .rounded)).foregroundColor(Color("WidgetAccent"))
            Text(timerInterval: entry.date...max(entry.date, until), countsDown: true)
                .font(.system(size: side * 0.135, weight: .heavy, design: .rounded)).monospacedDigit()
                .multilineTextAlignment(.center)
            Text(note).font(.system(size: side * 0.06, weight: .semibold, design: .rounded)).foregroundColor(.secondary)
        }
        .lineLimit(1)
        .minimumScaleFactor(0.6)
        .frame(width: side * 0.62)
        .accessibilityElement(children: .combine)
    }

    // The same measures as PrayerClock.java.
    private func draw(_ context: inout GraphicsContext, _ size: CGSize, _ arcs: [WidgetData.Arc], _ forbidden: [WidgetData.Arc], _ next: Double) {
        let side = min(size.width, size.height)
        let middle = CGPoint(x: size.width / 2, y: size.height / 2)
        let radius = side * 0.415, thickness = side * 0.07
        let accent = Color("WidgetAccent")
        let point = { (angle: Double, r: CGFloat) in
            CGPoint(x: middle.x + r * CGFloat(cos(angle * .pi / 180)), y: middle.y + r * CGFloat(sin(angle * .pi / 180)))
        }
        let circle = { (center: CGPoint, r: CGFloat) in
            Path(ellipseIn: CGRect(x: center.x - r, y: center.y - r, width: r * 2, height: r * 2))
        }

        context.stroke(circle(middle, radius), with: .color(.primary.opacity(0.06)), lineWidth: thickness)

        let now = entry.date.timeIntervalSince1970 * 1000
        for arc in arcs {
            // Room for the round ends and a gap to the next arc.
            let start = angle(arc.from) + 6
            let sweep = max((arc.to - arc.from) / 86_400_000 * 360 - 12, 0.5)
            var path = Path()
            path.addArc(center: middle, radius: radius, startAngle: .degrees(start), endAngle: .degrees(start + sweep), clockwise: false)
            // Isha can last past 12 am: then the time belongs to yesterday's arc.
            let isNow = [now, now + 86_400_000].contains { arc.from <= $0 && $0 < arc.to }
            let strength = isNow ? 1 : arc.from == next ? 0.5 : 0.2
            context.stroke(path, with: .color(accent.opacity(strength)), style: StrokeStyle(lineWidth: thickness, lineCap: .round))
        }

        for time in forbidden {
            let start = angle(time.from)
            var path = Path()
            path.addArc(center: middle, radius: radius, startAngle: .degrees(start), endAngle: .degrees(start + (time.to - time.from) / 86_400_000 * 360), clockwise: false)
            context.stroke(path, with: .color(Color("WidgetForbidden")), lineWidth: thickness)
        }

        // Midnight at the top, noon at the bottom.
        for (symbol, angle) in [("moon.fill", -90.0), ("sun.max.fill", 90.0)] {
            context.draw(
                Text(Image(systemName: symbol)).font(.system(size: side * 0.065)).foregroundColor(.secondary),
                at: point(angle, side * 0.305)
            )
        }

        let dot = point(angle(now), radius)
        context.fill(circle(dot, side * 0.052), with: .color(Color("WidgetBackground")))
        let isForbidden = forbidden.contains { $0.from <= now && now < $0.to }
        context.fill(circle(dot, side * 0.034), with: .color(isForbidden ? Color("WidgetForbidden") : accent))
    }

    /// Where a moment is on the ring, in degrees.
    private func angle(_ milliseconds: Double) -> Double {
        let c = Calendar.current.dateComponents([.hour, .minute, .second], from: Date(timeIntervalSince1970: milliseconds / 1000))
        let seconds = Double((c.hour ?? 0) * 3600 + (c.minute ?? 0) * 60 + (c.second ?? 0))
        return seconds / 86_400 * 360 - 90
    }
}

private extension View {
    @ViewBuilder
    func clockSurface() -> some View {
        if #available(iOSApplicationExtension 17.0, *) {
            containerBackground(for: .widget) { Color("WidgetBackground") }
        } else {
            frame(maxWidth: .infinity, maxHeight: .infinity).background(Color("WidgetBackground"))
        }
    }
}
