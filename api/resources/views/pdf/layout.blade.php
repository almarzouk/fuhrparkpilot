<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<title>@yield('title')</title>
<style>
  body { font-family: DejaVu Sans, sans-serif; font-size: 10.5pt; color: #1f2937; }
  h1 { font-size: 16pt; margin: 0 0 4pt; color: #0f3d5e; }
  .muted { color: #6b7280; font-size: 9pt; }
  table { width: 100%; border-collapse: collapse; margin-top: 10pt; }
  th, td { border-bottom: 1px solid #e5e7eb; padding: 5pt 4pt; text-align: left; vertical-align: top; }
  th { background: #f3f4f6; font-size: 9pt; text-transform: uppercase; letter-spacing: .03em; }
  .ok { color: #047857; } .defect { color: #b45309; } .severe { color: #b91c1c; font-weight: bold; }
  .box { border: 1px solid #d1d5db; padding: 8pt; margin-top: 10pt; }
  .sign { margin-top: 36pt; border-top: 1px solid #9ca3af; width: 45%; padding-top: 3pt; font-size: 9pt; color: #6b7280; }
  .demo { background: #fef3c7; padding: 4pt 6pt; font-size: 8.5pt; margin-bottom: 8pt; }
</style>
</head>
<body>
<div class="demo">Demo-Umgebung, keine echten Daten · FuhrparkPilot</div>
@yield('content')
</body>
</html>
