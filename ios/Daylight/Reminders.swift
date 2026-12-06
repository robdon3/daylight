import Foundation
import UserNotifications

/// Reminders for plans: a notification on this phone at the time you chose. Nothing is sent anywhere: the phone keeps the schedule itself.
final class Reminders: NSObject, UNUserNotificationCenterDelegate {
    static let shared = Reminders()
    private let center = UNUserNotificationCenter.current()

    /// Called with the event's id when a reminder is tapped.
    var onOpen: ((String) -> Void)? { didSet { if let id = tapped, let onOpen { tapped = nil; onOpen(id) } } }
    private var tapped: String?      // tapped before the page was up (the tap launched the app)

    /// Schedules (or moves) the reminder for one event. Throws "denied" if notifications are off for Daylight.
    func set(id: String, title: String, body: String, at: Date) async throws {
        guard at > Date() else { throw BridgeError("past") }
        guard (try? await center.requestAuthorization(options: [.alert, .sound])) == true else { throw BridgeError("denied") }
        let content = UNMutableNotificationContent()
        content.title = title; content.body = body; content.sound = .default; content.userInfo = ["event": id]
        let when = Calendar.current.dateComponents([.year, .month, .day, .hour, .minute, .second], from: at)
        try await center.add(UNNotificationRequest(identifier: id, content: content, trigger: UNCalendarNotificationTrigger(dateMatching: when, repeats: false)))
    }

    func clear(id: String) { center.removePendingNotificationRequests(withIdentifiers: [id]) }

    /// The events that still have a reminder waiting.
    func waiting() async -> [String] { await center.pendingNotificationRequests().map(\.identifier) }

    // The system calls these off the main thread, so they take what they need and come back to it.
    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification,
                                            withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void) {
        completionHandler([.banner, .list, .sound])      // show it even while Daylight is open
    }

    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse,
                                            withCompletionHandler completionHandler: @escaping () -> Void) {
        let id = response.notification.request.content.userInfo["event"] as? String
        Task { @MainActor in
            if let id { if let onOpen = Reminders.shared.onOpen { onOpen(id) } else { Reminders.shared.tapped = id } }
        }
        completionHandler()
    }
}
