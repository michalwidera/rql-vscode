#!/usr/bin/env python3
"""Build rql-vscode extension as a .vsix package without external tools."""

import json
import os
import sys
import zipfile

with open("package.json") as f:
    pkg = json.load(f)

name = pkg["name"]
version = pkg["version"]
display_name = pkg["displayName"]
categories = ",".join(pkg.get("categories", []))
description = pkg["description"]
icon = pkg["icon"]
repository = pkg["repository"]["url"]
engine = pkg["engines"]["vscode"]
publisher = pkg["publisher"]
out = f"{name}-{version}.vsix"

manifest = f"""<?xml version="1.0" encoding="utf-8"?>
<PackageManifest Version="2.0.0" xmlns="http://schemas.microsoft.com/developer/vsx-schema/2011" xmlns:d="http://schemas.microsoft.com/developer/vsx-schema-design/2011">
  <Metadata>
    <Identity Language="en-US" Id="{name}" Version="{version}" Publisher="{publisher}" />
    <DisplayName>{display_name}</DisplayName>
    <Description xml:space="preserve">{description}</Description>
    <Tags>{name},__ext_rql,__ext_desc</Tags>
    <Categories>{categories}</Categories>
    <GalleryFlags>Public</GalleryFlags>
    <Properties>
      <Property Id="Microsoft.VisualStudio.Code.Engine" Value="{engine}" />
      <Property Id="Microsoft.VisualStudio.Code.ExtensionDependencies" Value="" />
      <Property Id="Microsoft.VisualStudio.Code.ExtensionPack" Value="" />
      <Property Id="Microsoft.VisualStudio.Code.ExtensionKind" Value="workspace" />
      <Property Id="Microsoft.VisualStudio.Code.LocalizedLanguages" Value="" />
      <Property Id="Microsoft.VisualStudio.Services.GitHubFlavoredMarkdown" Value="true" />
      <Property Id="Microsoft.VisualStudio.Services.Links.Source" Value="{repository}" />
    </Properties>
  </Metadata>
  <Installation>
    <InstallationTarget Id="Microsoft.VisualStudio.Code"/>
  </Installation>
  <Dependencies/>
  <Assets>
    <Asset Type="Microsoft.VisualStudio.Code.Manifest"            Path="extension/package.json"    Addressable="true" />
    <Asset Type="Microsoft.VisualStudio.Services.Content.Details" Path="extension/README.md"        Addressable="true" />
    <Asset Type="Microsoft.VisualStudio.Services.Content.Changelog" Path="extension/CHANGELOG.md"  Addressable="true" />
    <Asset Type="Microsoft.VisualStudio.Services.Content.License" Path="extension/LICENSE.txt"     Addressable="true" />
    <Asset Type="Microsoft.VisualStudio.Services.Icons.Default"  Path="extension/{icon}"         Addressable="true" />
  </Assets>
</PackageManifest>"""

content_types = """<?xml version="1.0" encoding="utf-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension=".vsixmanifest" ContentType="text/xml" />
  <Default Extension=".json"         ContentType="application/json" />
  <Default Extension=".md"           ContentType="text/markdown" />
  <Default Extension=".js"           ContentType="application/javascript" />
  <Default Extension=".tmLanguage"   ContentType="text/xml" />
  <Default Extension=".tmLanaguage"  ContentType="text/xml" />
  <Default Extension=".xml"          ContentType="text/xml" />
  <Default Extension=".txt"          ContentType="text/plain" />
  <Default Extension=".png"          ContentType="image/png" />
</Types>"""

files_to_include = [
    ("package.json",                    "extension/package.json"),
    ("package.nls.json",                "extension/package.nls.json"),
    ("package.nls.pl.json",             "extension/package.nls.pl.json"),
    ("README.md",                       "extension/README.md"),
    ("CHANGELOG.md",                    "extension/CHANGELOG.md"),
    ("LICENSE",                         "extension/LICENSE.txt"),
    (pkg["icon"],                       f"extension/{pkg['icon']}"),
    ("language-configuration.json",     "extension/language-configuration.json"),
    ("syntaxes/rql.tmLanaguage",        "extension/syntaxes/rql.tmLanaguage"),
    ("extension.js",                    "extension/extension.js"),
    ("lib/preview-logic.js",            "extension/lib/preview-logic.js"),
    ("lib/i18n.js",                     "extension/lib/i18n.js"),
]

# Brak pliku (np. extension.js, na ktory wskazuje "main") daje niedzialajace
# rozszerzenie, wiec przerywa budowanie zamiast pakowac niepelna paczke.
missing = [src for src, _ in files_to_include if not os.path.exists(src)]
if missing:
    for src in missing:
        print(f"  MISSING: {src}")
    sys.exit(1)

with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    z.writestr("extension.vsixmanifest", manifest)
    z.writestr("[Content_Types].xml", content_types)
    for src, dst in files_to_include:
        z.write(src, dst)
        print(f"  + {dst}")

print(f"\nBuilt: {out} ({os.path.getsize(out)} bytes)")
