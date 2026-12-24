import AppKit
import QuartzCore

/// Movements with Apple's springs. Nothing moves for somebody who has asked their Mac for less movement.
@MainActor
enum Motion {
    /// Where something was, where it goes and since when. The panel is often drawn again in the middle of it.
    struct Glide {
        let from: CGFloat
        let to: CGFloat
        let began: CFTimeInterval
    }
    enum Way: String { case across = "transform.translation.x", down = "transform.translation.y" }

    private static var isWanted: Bool { !NSWorkspace.shared.accessibilityDisplayShouldReduceMotion }

    /// Goes a little too far and comes back.
    private static func spring(_ path: String) -> CASpringAnimation {
        let spring = CASpringAnimation(keyPath: path)
        spring.stiffness = 320
        spring.damping = 25
        spring.duration = spring.settlingDuration
        return spring
    }

    /// Lets a view that is already where it belongs come from where it was.
    static func slide(_ view: NSView, _ way: Way, _ glide: Glide) {
        let slide = spring(way.rawValue)
        guard isWanted, glide.from != glide.to, CACurrentMediaTime() - glide.began < slide.duration else { return }
        slide.fromValue = glide.from - glide.to
        slide.toValue = 0
        slide.isAdditive = true
        slide.beginTime = glide.began
        slide.fillMode = .backwards
        view.wantsLayer = true
        view.layer?.add(slide, forKey: "slide")
    }

    /// Comes in from a little further down, one after the other.
    static func arrive(_ view: NSView, after others: Int) {
        guard isWanted else { return }
        let rise = spring(Way.down.rawValue), light = CABasicAnimation(keyPath: "opacity"), begin = CACurrentMediaTime() + Double(others) * 0.024
        rise.fromValue = 9
        rise.toValue = 0
        rise.isAdditive = true
        light.fromValue = 0
        light.toValue = 1
        light.duration = 0.2
        view.wantsLayer = true
        for (name, move) in [("rise", rise), ("light", light)] as [(String, CABasicAnimation)] {
            move.beginTime = begin
            move.fillMode = .backwards
            view.layer?.add(move, forKey: name)
        }
    }

    /// Gives way under the finger and springs back when it is let go, which is size 1.
    static func press(_ view: NSView, to size: CGFloat) {
        guard isWanted else { return }
        view.wantsLayer = true
        guard let layer = view.layer else { return }
        let press = spring("transform")
        press.fromValue = NSValue(caTransform3D: layer.presentation()?.transform ?? CATransform3DIdentity)
        press.toValue = NSValue(caTransform3D: scaled(view, size))
        press.fillMode = .forwards
        press.isRemovedOnCompletion = size == 1
        layer.add(press, forKey: "press")
    }

    /// Comes up out of its middle.
    static func popUp(_ view: NSView) {
        guard isWanted else { return }
        view.wantsLayer = true
        let grow = spring("transform")
        grow.fromValue = NSValue(caTransform3D: scaled(view, 0.4))
        grow.toValue = NSValue(caTransform3D: CATransform3DIdentity)
        view.layer?.add(grow, forKey: "popUp")
    }

    /// Larger or smaller around its middle, wherever its layer is held.
    private static func scaled(_ view: NSView, _ size: CGFloat) -> CATransform3D {
        let anchor = view.layer?.anchorPoint ?? .zero, x = (0.5 - anchor.x) * view.bounds.width, y = (0.5 - anchor.y) * view.bounds.height
        return CATransform3DTranslate(CATransform3DScale(CATransform3DMakeTranslation(x, y, 0), size, size, 1), -x, -y, 0)
    }
}
