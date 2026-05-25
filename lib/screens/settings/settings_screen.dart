import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:my_stock/l10n/app_localizations.dart';
import 'package:share_plus/share_plus.dart';
import 'package:file_picker/file_picker.dart';
import 'dart:convert';
import 'dart:io';
import 'package:path_provider/path_provider.dart';

import '../../providers/product_provider.dart';
import '../../providers/locale_provider.dart';
import '../../providers/sale_provider.dart';
import '../../providers/theme_provider.dart';
import '../../core/database/database_helper.dart';

class SettingsScreen extends ConsumerWidget {
  const SettingsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final locale = ref.watch(localeProvider);
    final themeMode = ref.watch(themeProvider);

    return Scaffold(
      appBar: AppBar(title: Text(l10n.settings)),
      body: ListView(
        children: [
          _SectionHeader(title: l10n.language),
          ListTile(
            leading: const Icon(Icons.language),
            title: Text(l10n.useSystemLanguage),
            trailing: locale == null
                ? const Icon(Icons.check, color: Colors.green)
                : null,
            onTap: () => ref.read(localeProvider.notifier).setLocale(null),
          ),
          ..._languageOptions().map(
            (opt) => ListTile(
              leading: Text(opt.flag, style: const TextStyle(fontSize: 22)),
              title: Text(opt.name),
              trailing: locale?.languageCode == opt.code
                  ? const Icon(Icons.check, color: Colors.green)
                  : null,
              onTap: () =>
                  ref.read(localeProvider.notifier).setLocale(Locale(opt.code)),
            ),
          ),
          const Divider(),
          _SectionHeader(title: l10n.appearance),
          _ThemeTile(
            label: l10n.systemTheme,
            icon: Icons.brightness_auto,
            value: ThemeMode.system,
            selected: themeMode,
            onTap: () =>
                ref.read(themeProvider.notifier).setTheme(ThemeMode.system),
          ),
          _ThemeTile(
            label: l10n.lightMode,
            icon: Icons.light_mode,
            value: ThemeMode.light,
            selected: themeMode,
            onTap: () =>
                ref.read(themeProvider.notifier).setTheme(ThemeMode.light),
          ),
          _ThemeTile(
            label: l10n.darkMode,
            icon: Icons.dark_mode,
            value: ThemeMode.dark,
            selected: themeMode,
            onTap: () =>
                ref.read(themeProvider.notifier).setTheme(ThemeMode.dark),
          ),
          const Divider(),
          _SectionHeader(title: l10n.dataManagement),
          ListTile(
            leading: const Icon(Icons.upload),
            title: Text(l10n.exportBackup),
            onTap: () => _exportBackup(context, l10n),
          ),
          ListTile(
            leading: const Icon(Icons.download),
            title: Text(l10n.importBackup),
            onTap: () => _importBackup(context, ref, l10n),
          ),
          const Divider(),
          _SectionHeader(title: l10n.about),
          ListTile(
            leading: const Icon(Icons.info_outline),
            title: Text(l10n.version),
            trailing: const Text('1.0.0'),
          ),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            child: Row(
              children: [
                const Icon(Icons.inventory_2, size: 20),
                const SizedBox(width: 16),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'My Stock',
                      style: TextStyle(fontWeight: FontWeight.w500),
                    ),
                    Text(
                      'Inventory & Stock Management',
                      style: TextStyle(fontSize: 12, color: Colors.grey),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _exportBackup(
    BuildContext context,
    AppLocalizations l10n,
  ) async {
    try {
      final data = await DatabaseHelper.instance.exportAll();
      final json = jsonEncode(data);
      final dir = await getTemporaryDirectory();
      final file = File(
        '${dir.path}/my_stock_backup_${DateTime.now().millisecondsSinceEpoch}.json',
      );
      await file.writeAsString(json);
      await SharePlus.instance.share(
        ShareParams(files: [XFile(file.path)], subject: 'My Stock Backup'),
      );
    } catch (e) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(l10n.backupError),
            backgroundColor: Colors.red,
          ),
        );
      }
    }
  }

  Future<void> _importBackup(
    BuildContext context,
    WidgetRef ref,
    AppLocalizations l10n,
  ) async {
    try {
      final mode = await showDialog<ImportMode>(
        context: context,
        builder: (ctx) => SimpleDialog(
          title: Text(l10n.importBackup),
          children: [
            SimpleDialogOption(
              onPressed: () => Navigator.pop(ctx, ImportMode.replaceAll),
              child: ListTile(
                leading: const Icon(Icons.restart_alt),
                title: Text(l10n.replaceAllData),
                subtitle: Text(l10n.replaceAllDataDescription),
              ),
            ),
            SimpleDialogOption(
              onPressed: () => Navigator.pop(ctx, ImportMode.mergeNew),
              child: ListTile(
                leading: const Icon(Icons.playlist_add),
                title: Text(l10n.mergeNewData),
                subtitle: Text(l10n.mergeNewDataDescription),
              ),
            ),
          ],
        ),
      );
      if (mode == null) return;

      final result = await FilePicker.pickFiles(
        type: FileType.custom,
        allowedExtensions: ['json'],
      );
      if (result == null || result.files.single.path == null) return;
      final file = File(result.files.single.path!);
      final json = await file.readAsString();
      final data = jsonDecode(json) as Map<String, dynamic>;
      await DatabaseHelper.instance.importAll(data, mode: mode);
      ref.invalidate(productsProvider);
      ref.invalidate(filteredProductsProvider);
      ref.invalidate(movementsProvider);
      ref.invalidate(recentMovementsProvider);
      ref.invalidate(dashboardStatsProvider);
      ref.invalidate(salesProvider);
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(l10n.importSuccess),
            backgroundColor: Colors.green,
          ),
        );
      }
    } catch (e) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(l10n.importError),
            backgroundColor: Colors.red,
          ),
        );
      }
    }
  }
}

class _SectionHeader extends StatelessWidget {
  final String title;
  const _SectionHeader({required this.title});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 4),
      child: Text(
        title,
        style: Theme.of(context).textTheme.labelLarge?.copyWith(
          color: Theme.of(context).colorScheme.primary,
        ),
      ),
    );
  }
}

class _ThemeTile extends StatelessWidget {
  final String label;
  final IconData icon;
  final ThemeMode value;
  final ThemeMode selected;
  final VoidCallback onTap;

  const _ThemeTile({
    required this.label,
    required this.icon,
    required this.value,
    required this.selected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return ListTile(
      leading: Icon(icon),
      title: Text(label),
      trailing: selected == value
          ? const Icon(Icons.check, color: Colors.green)
          : null,
      onTap: onTap,
    );
  }
}

class _LangOption {
  final String code;
  final String name;
  final String flag;
  const _LangOption(this.code, this.name, this.flag);
}

List<_LangOption> _languageOptions() {
  return const [
    _LangOption('en', 'English', '🇬🇧'),
    _LangOption('zh', '中文', '🇨🇳'),
    _LangOption('hi', 'हिन्दी', '🇮🇳'),
    _LangOption('es', 'Español', '🇪🇸'),
    _LangOption('ar', 'العربية', '🇸🇦'),
    _LangOption('fr', 'Français', '🇫🇷'),
    _LangOption('bn', 'বাংলা', '🇧🇩'),
    _LangOption('pt', 'Português', '🇧🇷'),
    _LangOption('id', 'Bahasa Indonesia', '🇮🇩'),
    _LangOption('ru', 'Русский', '🇷🇺'),
  ];
}
