// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class AppLocalizationsEn extends AppLocalizations {
  AppLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get appTitle => 'My Stock';

  @override
  String get navHome => 'Home';

  @override
  String get navProducts => 'Products';

  @override
  String get navMovements => 'Movements';

  @override
  String get navSales => 'Sales';

  @override
  String get navSettings => 'Settings';

  @override
  String get save => 'Save';

  @override
  String get cancel => 'Cancel';

  @override
  String get delete => 'Delete';

  @override
  String get edit => 'Edit';

  @override
  String get confirm => 'Confirm';

  @override
  String get yes => 'Yes';

  @override
  String get no => 'No';

  @override
  String get ok => 'OK';

  @override
  String get back => 'Back';

  @override
  String get search => 'Search';

  @override
  String get add => 'Add';

  @override
  String get close => 'Close';

  @override
  String get loading => 'Loading...';

  @override
  String get error => 'Error';

  @override
  String get success => 'Success';

  @override
  String get optional => '(optional)';

  @override
  String get noData => 'No data available';

  @override
  String get areYouSure => 'Are you sure?';

  @override
  String get thisActionCannotBeUndone => 'This action cannot be undone.';

  @override
  String get unknownProduct => 'Unknown product';

  @override
  String get all => 'All';

  @override
  String get filter => 'Filter';

  @override
  String get products => 'Products';

  @override
  String get addProduct => 'Add product';

  @override
  String get editProduct => 'Edit product';

  @override
  String get deleteProduct => 'Delete product';

  @override
  String get productName => 'Product name';

  @override
  String get barcode => 'Barcode';

  @override
  String get sku => 'SKU';

  @override
  String get price => 'Price';

  @override
  String get cost => 'Cost';

  @override
  String get currentStock => 'Current stock';

  @override
  String get minimumStock => 'Minimum stock';

  @override
  String get image => 'Image';

  @override
  String get addImage => 'Add image';

  @override
  String get takePhoto => 'Take photo';

  @override
  String get chooseFromGallery => 'Choose from gallery';

  @override
  String get changeImage => 'Change image';

  @override
  String get removeImage => 'Remove image';

  @override
  String get noProducts => 'No products found';

  @override
  String get searchProducts => 'Search products...';

  @override
  String get searchProduct => 'Search product';

  @override
  String get productDeleted => 'Product deleted';

  @override
  String get productSaved => 'Product saved';

  @override
  String get lowStock => 'Low stock';

  @override
  String get outOfStock => 'Out of stock';

  @override
  String get insufficientStock => 'Insufficient stock';

  @override
  String get inStock => 'In stock';

  @override
  String get stockStatus => 'Stock status';

  @override
  String get productDetail => 'Product detail';

  @override
  String get adjustStock => 'Adjust stock';

  @override
  String get stockHistory => 'Stock history';

  @override
  String get barcodeScanner => 'Scan code';

  @override
  String get scanBarcode => 'Scan barcode';

  @override
  String get pointCameraAtBarcode => 'Point the camera at a barcode';

  @override
  String get barcodeDetected => 'Barcode detected';

  @override
  String get productFound => 'Product found';

  @override
  String get productNotFound => 'Product not found';

  @override
  String get createProductWithBarcode => 'Create product with this barcode';

  @override
  String get barcodeValue => 'Barcode';

  @override
  String get scanAgain => 'Scan again';

  @override
  String get torchOn => 'Turn torch on';

  @override
  String get torchOff => 'Turn torch off';

  @override
  String get switchCamera => 'Switch camera';

  @override
  String get stockMovements => 'Stock movements';

  @override
  String get addMovement => 'Add movement';

  @override
  String get movementType => 'Movement type';

  @override
  String get movementIn => 'Stock in';

  @override
  String get movementOut => 'Stock out';

  @override
  String get movementSale => 'Sale';

  @override
  String get movementAdjustment => 'Adjustment';

  @override
  String get movementHistory => 'History';

  @override
  String get quantity => 'Quantity';

  @override
  String get note => 'Note';

  @override
  String get date => 'Date';

  @override
  String get noMovements => 'No movements yet';

  @override
  String get movementSaved => 'Movement saved';

  @override
  String get selectProduct => 'Select product';

  @override
  String get stockMovementsReportTitle => 'Stock movements report';

  @override
  String get sales => 'Sales';

  @override
  String get sale => 'Sale';

  @override
  String get newSale => 'New sale';

  @override
  String get addItem => 'Add item';

  @override
  String get saleTotal => 'Total';

  @override
  String get saleItems => 'Items';

  @override
  String get completeSale => 'Sell';

  @override
  String get cancelSale => 'Cancel sale';

  @override
  String get noSales => 'No sales yet';

  @override
  String get unitPrice => 'Unit price';

  @override
  String get total => 'Total';

  @override
  String get subtotal => 'Subtotal';

  @override
  String get saleCompleted => 'Sale completed';

  @override
  String get emptySaleWarning => 'Add at least one item to complete the sale';

  @override
  String get saleDeleted => 'Sale deleted';

  @override
  String get settings => 'Settings';

  @override
  String get language => 'Language';

  @override
  String get useSystemLanguage => 'Use system language';

  @override
  String get appearance => 'Appearance';

  @override
  String get darkMode => 'Dark mode';

  @override
  String get lightMode => 'Light mode';

  @override
  String get systemTheme => 'System default';

  @override
  String get theme => 'Theme';

  @override
  String get backup => 'Backup';

  @override
  String get exportBackup => 'Export full backup';

  @override
  String get importBackup => 'Import backup';

  @override
  String get backupSuccess => 'Backup exported successfully';

  @override
  String get importSuccess => 'Backup imported successfully';

  @override
  String get backupError => 'Error exporting backup';

  @override
  String get importError => 'Error importing backup';

  @override
  String get replaceAllData => 'Start over';

  @override
  String get replaceAllDataDescription =>
      'Deletes current data and imports the full backup.';

  @override
  String get mergeNewData => 'Add to existing';

  @override
  String get mergeNewDataDescription =>
      'Adds new barcodes, or products without a barcode whose name is new.';

  @override
  String get about => 'About';

  @override
  String get version => 'Version';

  @override
  String get dataManagement => 'Data management';

  @override
  String get totalProducts => 'Total products';

  @override
  String get lowStockAlert => 'Low stock alert';

  @override
  String get todaySales => 'Today\'s sales';

  @override
  String get stockValue => 'Stock value';

  @override
  String get recentMovements => 'Recent movements';

  @override
  String get quickActions => 'Quick actions';

  @override
  String get viewAll => 'View all';

  @override
  String get generateReport => 'Generate report';

  @override
  String get generate => 'Generate';

  @override
  String get startDate => 'Start';

  @override
  String get endDate => 'End';

  @override
  String get reportExportHint =>
      'Data between the selected dates will be exported.';

  @override
  String get reportGenerationError => 'Could not generate the report';

  @override
  String get salesReportTitle => 'Sales report';

  @override
  String get fieldRequired => 'This field is required';

  @override
  String get invalidPrice => 'Enter a valid price';

  @override
  String get invalidQuantity => 'Enter a valid quantity';

  @override
  String get mustBePositive => 'Value must be positive';

  @override
  String get langEnglish => 'English';

  @override
  String get langChinese => 'Chinese';

  @override
  String get langHindi => 'Hindi';

  @override
  String get langSpanish => 'Spanish';

  @override
  String get langArabic => 'Arabic';

  @override
  String get langFrench => 'French';

  @override
  String get langBengali => 'Bengali';

  @override
  String get langPortuguese => 'Portuguese';

  @override
  String get langIndonesian => 'Indonesian';

  @override
  String get langRussian => 'Russian';

  @override
  String get productPhotos => 'Product photos';

  @override
  String get productSearchNoMatch =>
      'I could not find a similar product. Add more photos to the product to improve search.';
}
