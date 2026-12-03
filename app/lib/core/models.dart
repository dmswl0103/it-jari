// 서버 JSON ↔ Dart. 이름은 shared/domain.ts 의 인터페이스와 같아요.
typedef Json = Map<String, dynamic>;

int _i(dynamic v) => v is num ? v.toInt() : int.tryParse('$v') ?? 0;
int? _ni(dynamic v) => v == null ? null : _i(v);
List<String> _ls(dynamic v) => (v as List? ?? const []).map((e) => '$e').toList();
Json? _m(dynamic v) => v == null ? null : Map<String, dynamic>.from(v as Map);

class User {
  final int id;
  final String email;
  final String name;
  final String role;
  final String? phone;
  User({required this.id, required this.email, required this.name, required this.role, this.phone});
  factory User.fromJson(Json j) =>
      User(id: _i(j['id']), email: j['email'] as String, name: j['name'] as String, role: j['role'] as String, phone: j['phone'] as String?);
}

class Preferences {
  final String category;
  final String mode;
  final String budget;
  final String residence;
  const Preferences({required this.category, required this.mode, required this.budget, required this.residence});
  factory Preferences.fromJson(Json j) => Preferences(
      category: j['category'] as String, mode: j['mode'] as String, budget: j['budget'] as String, residence: j['residence'] as String);
  Json toJson() => {'category': category, 'mode': mode, 'budget': budget, 'residence': residence};
}

class Assets {
  final String place, regulars, equipment, knowhow;
  const Assets({this.place = '', this.regulars = '', this.equipment = '', this.knowhow = ''});
  factory Assets.fromJson(Json j) => Assets(
      place: j['place'] as String? ?? '',
      regulars: j['regulars'] as String? ?? '',
      equipment: j['equipment'] as String? ?? '',
      knowhow: j['knowhow'] as String? ?? '');
  Json toJson() => {'place': place, 'regulars': regulars, 'equipment': equipment, 'knowhow': knowhow};
}

class PlaceInfo {
  final Json raw;
  PlaceInfo(this.raw);
  Json get footTraffic => raw['footTraffic'] as Json;
  Json get nearby => raw['nearby'] as Json;
  Json get reviews => raw['reviews'] as Json;
  String get summary => raw['summary'] as String? ?? '';
}

class RevenueYear {
  final int year;
  final int amount;
  RevenueYear(this.year, this.amount);
}

class ListingPrivate {
  final List<RevenueYear> revenue;
  final int? deposit;
  final int? monthlyRent;
  final String landlordState;
  final String landlordNote;
  final String revenueDocs;
  ListingPrivate({required this.revenue, this.deposit, this.monthlyRent, required this.landlordState, required this.landlordNote, required this.revenueDocs});
  factory ListingPrivate.fromJson(Json j) => ListingPrivate(
        revenue: (j['revenue'] as List? ?? []).map((r) => RevenueYear(_i(r['year']), _i(r['amount']))).toList(),
        deposit: _ni(j['deposit']),
        monthlyRent: _ni(j['monthlyRent']),
        landlordState: j['landlordState'] as String,
        landlordNote: j['landlordNote'] as String? ?? '',
        revenueDocs: j['revenueDocs'] as String,
      );
}

class Listing {
  final int id;
  final String alias;
  final String category;
  final List<String> convertibleTo;
  final int years;
  final String area;
  final String areaDetail;
  final String revenueBand;
  final List<String> modes;
  final int transferMin;
  final int transferMax;
  final String handoverWhen;
  final String ownerNote;
  final String reason;
  final Assets assets;
  final String allowedUse;
  final PlaceInfo? place;
  final Map<String, String> verification;
  final String status;
  final bool featured;
  // 상세 / 내 매물 / 관리자
  final ListingPrivate? private;
  final Json? viewer;
  final int viewCount;
  final int inquiryCount;
  final String? featuredUntil;
  final bool pendingAd;
  final String? rejectReason;
  final Json? owner;

  Listing.fromJson(Json j)
      : id = _i(j['id']),
        alias = j['alias'] as String,
        category = j['category'] as String,
        convertibleTo = _ls(j['convertibleTo']),
        years = _i(j['years']),
        area = j['area'] as String,
        areaDetail = j['areaDetail'] as String? ?? '',
        revenueBand = j['revenueBand'] as String,
        modes = _ls(j['modes']),
        transferMin = _i(j['transferMin']),
        transferMax = _i(j['transferMax']),
        handoverWhen = j['handoverWhen'] as String,
        ownerNote = j['ownerNote'] as String? ?? '',
        reason = j['reason'] as String? ?? '',
        assets = Assets.fromJson(_m(j['assets']) ?? {}),
        allowedUse = j['allowedUse'] as String? ?? '',
        place = j['place'] == null ? null : PlaceInfo(_m(j['place'])!),
        verification = (_m(j['verification']) ?? {}).map((k, v) => MapEntry(k, '$v')),
        status = j['status'] as String,
        featured = j['featured'] == true,
        private = j['private'] == null ? null : ListingPrivate.fromJson(_m(j['private'])!),
        viewer = _m(j['viewer']),
        viewCount = _i(j['viewCount']),
        inquiryCount = _i(j['inquiryCount']),
        featuredUntil = j['featuredUntil'] as String?,
        pendingAd = j['pendingAd'] == true,
        rejectReason = j['rejectReason'] as String?,
        owner = _m(j['owner']);

  bool get viewerIsOwner => viewer?['isOwner'] == true;
  bool get viewerIsAdmin => viewer?['isAdmin'] == true;
  int? get viewerConversationId => _ni(viewer?['conversationId']);
  String? get viewerStage => viewer?['stage'] as String?;
  String ver(String field) => verification[field] ?? 'unknown';
}

class Message {
  final int id;
  final int conversationId;
  final int? senderId;
  final String kind;
  final String body;
  final DateTime createdAt;
  Message({required this.id, required this.conversationId, this.senderId, required this.kind, required this.body, required this.createdAt});
  factory Message.fromJson(Json j) => Message(
        id: _i(j['id']),
        conversationId: _i(j['conversationId']),
        senderId: _ni(j['senderId']),
        kind: j['kind'] as String,
        body: j['body'] as String,
        createdAt: DateTime.parse(j['createdAt'] as String).toLocal(),
      );
}

class Conversation {
  final int id;
  final int listingId;
  final String listingAlias;
  final String stage;
  final String myRole;
  final String counterpartName;
  final String? lastMessage;
  final String? lastMessageAt;
  final int unread;
  final String? listingStatus;
  final int? dealPrice;
  final List<Message> messages;

  Conversation.fromJson(Json j)
      : id = _i(j['id']),
        listingId = _i(j['listingId']),
        listingAlias = j['listingAlias'] as String,
        stage = j['stage'] as String,
        myRole = j['myRole'] as String,
        counterpartName = j['counterpartName'] as String,
        lastMessage = j['lastMessage'] as String?,
        lastMessageAt = j['lastMessageAt'] as String?,
        unread = _i(j['unread']),
        listingStatus = j['listingStatus'] as String?,
        dealPrice = _ni(j['dealPrice']),
        messages = (j['messages'] as List? ?? []).map((m) => Message.fromJson(m as Json)).toList();
}

class AdOrder {
  final Json raw;
  AdOrder(this.raw);
  int get id => _i(raw['id']);
  int get listingId => _i(raw['listingId']);
  String get listingAlias => raw['listingAlias'] as String? ?? '';
  String get plan => raw['plan'] as String;
  int get days => _i(raw['days']);
  int get amountWon => _i(raw['amountWon']);
  String get status => raw['status'] as String;
  String? get startsAt => raw['startsAt'] as String?;
  String? get endsAt => raw['endsAt'] as String?;
  String get ownerName => raw['ownerName'] as String? ?? '';
  String get ownerEmail => raw['ownerEmail'] as String? ?? '';
}

class FeeRecord {
  final Json raw;
  FeeRecord(this.raw);
  int get id => _i(raw['id']);
  String get listingAlias => raw['listingAlias'] as String;
  String get payer => raw['payer'] as String;
  String get payerName => raw['payerName'] as String;
  String get payerEmail => raw['payerEmail'] as String;
  String? get payerPhone => raw['payerPhone'] as String?;
  int get dealPrice => _i(raw['dealPrice']);
  num get ratePercent => raw['ratePercent'] as num;
  int get amountWon => _i(raw['amountWon']);
  String get status => raw['status'] as String;
}
