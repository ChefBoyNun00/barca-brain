// Writes the app's Hebrew headline letters (black weight) as drawing paths, for the share pictures.
// The picture maker (next/og) cannot read our .woff2 font and cannot write right to left.
// usage, on a Mac: swift scripts/export-hebrew-letters.swift > src/features/share/hebrew-letters.json
import CoreText
import Foundation

let url = URL(fileURLWithPath: "src/assets/fonts/NotoSansHebrew-Condensed.woff2")
let found = CTFontManagerCreateFontDescriptorsFromURL(url as CFURL) as! [CTFontDescriptor]
let weight = 0x7767_6874 // 'wght'
let black = CTFontDescriptorCreateCopyWithAttributes(
  found[0], [kCTFontVariationAttribute: [weight: 900]] as CFDictionary)
let font = CTFontCreateWithFontDescriptor(black, 1000, nil)
let n = { (v: CGFloat) in String(Int(v.rounded())) }
var letters: [String: [String: Any]] = [:]
for code in Array(0x05D0...0x05EA) + [0x05BE, 0x05F3, 0x05F4, 0x2E, 0x27, 0x2D] {
  var char = UniChar(code)
  var glyph = CGGlyph()
  guard CTFontGetGlyphsForCharacters(font, &char, &glyph, 1) else { continue }
  var d = ""
  CTFontCreatePathForGlyph(font, glyph, nil)?.applyWithBlock { e in
    let p = e.pointee.points
    let at = { (i: Int) in "\(n(p[i].x)) \(n(-p[i].y))" }
    switch e.pointee.type {
    case .moveToPoint: d += "M" + at(0)
    case .addLineToPoint: d += "L" + at(0)
    case .addQuadCurveToPoint: d += "Q" + at(0) + " " + at(1)
    case .addCurveToPoint: d += "C" + at(0) + " " + at(1) + " " + at(2)
    default: d += "Z"
    }
  }
  var advance = CGSize()
  CTFontGetAdvancesForGlyphs(font, .horizontal, &glyph, &advance, 1)
  letters[String(UnicodeScalar(code)!)] = ["width": Int(advance.width.rounded()), "path": d]
}
let json = try JSONSerialization.data(withJSONObject: letters, options: [.prettyPrinted, .sortedKeys])
print(String(data: json, encoding: .utf8)!)
