import SwiftUI
import WidgetKit

/// The next prayer and the time left until it, for the Lock Screen (also seen when
/// the notifications are pulled down). iOS has no notification that stays for good.
struct PrayerCountdown: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "PrayerCountdown", provider: LifeProvider()) { entry in
            PrayerCountdownView(entry: entry).lockScreenSurface()
        }
        .configurationDisplayName(inPhoneLanguage("Prayer countdown", bn: "সালাতের বাকি সময়", ar: "العد التنازلي للصلاة"))
        .description(inPhoneLanguage("The next prayer and the time left.", bn: "পরের সালাত আর কত সময় বাকি।", ar: "الصلاة القادمة والوقت المتبقي."))
        .supportedFamilies([.accessoryRectangular, .accessoryCircular, .accessoryInline])
    }
}

struct PrayerCountdownView: View {
    @Environment(\.widgetFamily) private var family
    let entry: LifeEntry

    var body: some View {
        if let data = entry.data, let next = data.next(entry.date)?.prayer {
            content(data, next)
                .environment(\.layoutDirection, data.rtl ? .rightToLeft : .leftToRight)
                .environment(\.locale, Locale(identifier: data.language))
        } else {
            Text(entry.data.map { $0.city.isEmpty ? $0.labels.chooseCity : $0.labels.open } ?? setupText)
                .font(.caption2)
                .minimumScaleFactor(0.6)
        }
    }

    @ViewBuilder
    private func content(_ data: WidgetData, _ next: WidgetData.Prayer) -> some View {
        let left = Text(timerInterval: entry.date...max(entry.date, next.date), countsDown: true)
        switch family {
        case .accessoryInline:
            Text("\(next.name) \(next.time)")
        case .accessoryCircular:
            ZStack {
                AccessoryWidgetBackground()
                VStack(spacing: 0) {
                    Text(next.name).font(.system(size: 12, weight: .semibold))
                    left.font(.system(size: 14, weight: .bold)).monospacedDigit().multilineTextAlignment(.center)
                }
                .lineLimit(1)
                .minimumScaleFactor(0.6)
                .padding(4)
            }
        default:
            VStack(alignment: .leading, spacing: 1) {
                Text("\(data.labels.next) · \(next.name)").font(.caption.weight(.semibold))
                Text(next.time).font(.headline)
                left.font(.headline).monospacedDigit().widgetAccentable()
            }
            .lineLimit(1)
            .minimumScaleFactor(0.7)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}

private extension View {
    @ViewBuilder
    func lockScreenSurface() -> some View {
        if #available(iOSApplicationExtension 17.0, *) {
            containerBackground(for: .widget) { Color.clear }
        } else {
            self
        }
    }
}
