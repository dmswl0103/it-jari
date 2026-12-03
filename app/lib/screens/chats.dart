// 대화 목록 · 대화방 — 실시간(SSE)으로 새 메시지·단계 변경을 받아요.
import 'dart:async';

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/domain.dart';
import '../core/models.dart';
import '../core/session.dart';
import '../ui/theme.dart';
import '../ui/widgets.dart';
import 'report.dart';

class ChatsScreen extends StatefulWidget {
  const ChatsScreen({super.key});
  @override
  State<ChatsScreen> createState() => _ChatsScreenState();
}

class _ChatsScreenState extends State<ChatsScreen> {
  List<Conversation>? list;
  String? error;
  StreamSubscription<Json>? sub;

  @override
  void initState() {
    super.initState();
    load();
    sub = context.read<Session>().realtime.events.listen((_) => load());
  }

  @override
  void dispose() {
    sub?.cancel();
    super.dispose();
  }

  Future<void> load() async {
    try {
      final r = await context.read<Session>().api.get('/conversations');
      if (mounted) setState(() => list = (r['conversations'] as List).map((j) => Conversation.fromJson(j as Json)).toList());
    } catch (e) {
      if (mounted) setState(() => error = '$e');
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = context.watch<Session>();
    return Scaffold(
      appBar: AppBar(title: const Text('대화')),
      body: RefreshIndicator(
        onRefresh: load,
        child: ListView(children: [
          if (error != null) Padding(padding: const EdgeInsets.all(20), child: ErrorBox(error!, onRetry: load)),
          if (list == null && error == null) const Loading(),
          if (list != null && list!.isEmpty)
            EmptyView('아직 대화가 없어요', body: s.isOwner ? '청년이 가게에 문의하면 여기에 대화가 생겨요.' : "마음에 드는 가게에서 '사장님께 문의하기'를 눌러 보세요."),
          for (final c in list ?? <Conversation>[])
            ListTile(
              contentPadding: const EdgeInsets.symmetric(horizontal: 20, vertical: 6),
              leading: CircleAvatar(
                backgroundColor: c.stage == 'cancelled' ? C.mist : C.brand,
                child: Text(c.counterpartName.characters.first, style: TextStyle(color: c.stage == 'cancelled' ? C.sub : Colors.white, fontWeight: FontWeight.w700)),
              ),
              title: Row(children: [
                Flexible(child: Text(c.counterpartName, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w700, color: C.brand))),
                const SizedBox(width: 6),
                Pill(stageLabel[c.stage]!),
              ]),
              subtitle: Text('${c.myRole == 'owner' ? '[${c.listingAlias}] ' : ''}${c.lastMessage ?? '대화를 시작해 보세요'}', maxLines: 1, overflow: TextOverflow.ellipsis),
              trailing: Column(mainAxisAlignment: MainAxisAlignment.center, crossAxisAlignment: CrossAxisAlignment.end, children: [
                Text(dateLabel(c.lastMessageAt), style: const TextStyle(fontSize: 12, color: C.sub)),
                if (c.unread > 0) Badge(label: Text('${c.unread}'), backgroundColor: C.accent),
              ]),
              onTap: () async {
                await push(context, ChatRoomScreen(id: c.id));
                load();
              },
            ),
        ]),
      ),
    );
  }
}

class ChatRoomScreen extends StatefulWidget {
  final int id;
  const ChatRoomScreen({super.key, required this.id});
  @override
  State<ChatRoomScreen> createState() => _ChatRoomScreenState();
}

class _ChatRoomScreenState extends State<ChatRoomScreen> {
  Conversation? conv;
  List<Message> messages = [];
  String? error;
  final input = TextEditingController();
  final scroll = ScrollController();
  bool sending = false;
  StreamSubscription<Json>? sub;

  Session get s => context.read<Session>();

  @override
  void initState() {
    super.initState();
    load();
    sub = s.realtime.events.listen((e) {
      if (e['type'] == 'message') {
        final m = Message.fromJson(e['message'] as Json);
        if (m.conversationId == widget.id) addMessages([m]);
      } else if ((e['type'] == 'conversation' && e['conversationId'] == widget.id) || e['type'] == 'hello') {
        load();
      }
    });
    input.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    sub?.cancel();
    input.dispose();
    scroll.dispose();
    super.dispose();
  }

  Future<void> load() async {
    try {
      final r = await s.api.get('/conversations/${widget.id}');
      final c = Conversation.fromJson(r['conversation'] as Json);
      if (!mounted) return;
      setState(() {
        conv = c;
        messages = c.messages;
        error = null;
      });
      markRead();
      toBottom();
    } catch (e) {
      if (mounted) setState(() => error = '$e');
    }
  }

  void addMessages(List<Message> ms) {
    final seen = messages.map((m) => m.id).toSet();
    final fresh = ms.where((m) => !seen.contains(m.id)).toList();
    if (fresh.isEmpty) return;
    setState(() => messages = [...messages, ...fresh]);
    markRead();
    toBottom();
  }

  void markRead() {
    if (messages.isEmpty) return;
    s.api.post('/conversations/${widget.id}/read', {'messageId': messages.last.id}).then((_) => s.refreshMe()).catchError((_) {});
  }

  void toBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (scroll.hasClients) scroll.animateTo(scroll.position.maxScrollExtent, duration: const Duration(milliseconds: 200), curve: Curves.easeOut);
    });
  }

  Future<void> send() async {
    final body = input.text.trim();
    if (body.isEmpty || sending) return;
    setState(() => sending = true);
    try {
      final r = await s.api.post('/conversations/${widget.id}/messages', {'body': body});
      input.clear();
      addMessages([Message.fromJson(r['message'] as Json)]);
    } catch (e) {
      if (mounted) snack(context, '$e');
    } finally {
      if (mounted) setState(() => sending = false);
    }
  }

  Future<void> act(String action, [Json extra = const {}]) async {
    try {
      await s.api.post('/conversations/${widget.id}/actions', {'action': action, ...extra});
      await load();
    } catch (e) {
      if (mounted) snack(context, '$e');
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = conv;
    if (c == null) {
      return Scaffold(appBar: AppBar(title: const Text('대화')), body: error != null ? Padding(padding: const EdgeInsets.all(20), child: ErrorBox(error!, onRetry: load)) : const Loading());
    }
    final me = context.watch<Session>().user?.id;
    return Scaffold(
      backgroundColor: C.mist,
      appBar: AppBar(
        title: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(c.counterpartName, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
          Text(c.listingAlias, style: const TextStyle(fontSize: 12, color: C.sub)),
        ]),
        actions: [TextButton(onPressed: () => push(context, ReportScreen(id: c.listingId)), child: const Text('리포트'))],
      ),
      body: Column(children: [
        _StageBar(c),
        _Actions(c, onAction: act),
        Expanded(
          child: ListView.builder(
            controller: scroll,
            padding: const EdgeInsets.all(14),
            itemCount: messages.length,
            itemBuilder: (_, i) => _Bubble(messages[i], mine: messages[i].kind == 'text' && messages[i].senderId == me),
          ),
        ),
        Container(
          color: Colors.white,
          padding: EdgeInsets.fromLTRB(12, 10, 12, 10 + MediaQuery.of(context).padding.bottom),
          child: c.stage == 'cancelled'
              ? const Padding(padding: EdgeInsets.all(8), child: Text('끝난 대화예요.', style: TextStyle(color: C.sub)))
              : Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
                  Expanded(
                    child: TextField(
                      key: const Key('chat-input'),
                      controller: input,
                      minLines: 1,
                      maxLines: 5,
                      maxLength: 2000,
                      textInputAction: TextInputAction.newline,
                      decoration: const InputDecoration(hintText: '메시지를 적어 주세요', counterText: ''),
                    ),
                  ),
                  const SizedBox(width: 8),
                  IconButton.filled(
                    key: const Key('chat-send'),
                    onPressed: input.text.trim().isEmpty || sending ? null : send,
                    style: IconButton.styleFrom(backgroundColor: C.accent, disabledBackgroundColor: C.accent.withValues(alpha: 0.4), minimumSize: const Size(48, 48)),
                    icon: const Icon(Icons.send, color: Colors.white),
                    tooltip: '보내기',
                  ),
                ]),
        ),
      ]),
    );
  }
}

class _StageBar extends StatelessWidget {
  final Conversation c;
  const _StageBar(this.c);
  @override
  Widget build(BuildContext context) {
    if (c.stage == 'cancelled') {
      return Container(width: double.infinity, color: Colors.white, padding: const EdgeInsets.all(10), child: Text(stageDesc['cancelled']!, textAlign: TextAlign.center, style: const TextStyle(color: C.sub)));
    }
    final cur = stageFlow.indexOf(c.stage);
    return Container(
      color: Colors.white,
      padding: const EdgeInsets.fromLTRB(8, 10, 8, 10),
      child: Column(children: [
        Row(children: [
          for (var i = 0; i < stageFlow.length; i++)
            Expanded(
              child: Column(children: [
                CircleAvatar(
                  radius: 12,
                  backgroundColor: i < cur || c.stage == 'done'
                      ? C.brand
                      : i == cur
                          ? (stageFlow[i] == 'trial' ? C.accent : C.brand)
                          : C.line,
                  child: i < cur || c.stage == 'done'
                      ? const Icon(Icons.check, size: 13, color: Colors.white)
                      : Text('${i + 1}', style: TextStyle(fontSize: 11, color: i == cur ? Colors.white : C.sub, fontWeight: FontWeight.w700)),
                ),
                const SizedBox(height: 3),
                Text(stageLabel[stageFlow[i]]!, style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: i == cur ? C.brand : C.sub)),
              ]),
            ),
        ]),
        const SizedBox(height: 6),
        Text(stageDesc[c.stage]!, style: const TextStyle(fontSize: 13)),
      ]),
    );
  }
}

class _Actions extends StatefulWidget {
  final Conversation c;
  final Future<void> Function(String, [Json]) onAction;
  const _Actions(this.c, {required this.onAction});
  @override
  State<_Actions> createState() => _ActionsState();
}

class _ActionsState extends State<_Actions> {
  String? busy;
  bool completing = false;
  final price = TextEditingController();

  Future<void> run(String a, [Json extra = const {}]) async {
    setState(() => busy = a);
    await widget.onAction(a, extra);
    if (mounted) {
      setState(() {
        busy = null;
        completing = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final c = widget.c;
    if (c.stage == 'cancelled') return const SizedBox.shrink();
    if (c.stage == 'done') {
      final mine = c.dealPrice == null ? null : brokerageFees(c.dealPrice!).where((f) => f.payer == c.myRole).firstOrNull;
      return Container(
        width: double.infinity,
        color: C.accentSoft,
        padding: const EdgeInsets.all(14),
        child: Text.rich(TextSpan(children: [
          const TextSpan(text: '이어받기가 성사됐어요.', style: TextStyle(color: C.accent, fontWeight: FontWeight.w700)),
          if (mine != null) TextSpan(text: '\n${payerLabel[c.myRole]} 중개료 ${formatWon(mine.amountWon)} (양도대금의 ${mine.ratePercent.toStringAsFixed(0)}%) — 잇-자리가 따로 안내해 드려요.'),
        ])),
      );
    }
    final owner = c.myRole == 'owner';
    final (String, String, String?)? primary = owner
        ? switch (c.stage) {
            'inquiry' => ('매출·임대 조건 공개하기', 'disclose', '이 청년에게만 보여요'),
            'disclosed' => ('2주 체험 시작하기', 'start_trial', '날짜를 정한 뒤 눌러 주세요'),
            'trial' => ('계약 단계로 넘어가기', 'start_contract', null),
            _ => null,
          }
        : switch (c.stage) {
            'inquiry' => ('매출·임대 조건 보여 달라고 부탁하기', 'request_disclose', null),
            'disclosed' => ('2주 체험 신청하기', 'request_trial', '사장님과 2주 동안 같이 일해 봐요'),
            _ => null,
          };
    final priceNum = int.tryParse(price.text.replaceAll(RegExp(r'[^\d]'), '')) ?? 0;

    return Container(
      color: Colors.white,
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
      child: Column(children: [
        if (primary != null) ...[
          Btn(primary.$1, small: true, loading: busy == primary.$2, onPressed: () => run(primary.$2)),
          if (primary.$3 != null) Padding(padding: const EdgeInsets.only(top: 4), child: Text(primary.$3!, style: const TextStyle(fontSize: 12, color: C.sub))),
        ],
        if (owner && c.stage == 'contract' && !completing) Btn('이어받기 성사로 표시하기', small: true, onPressed: () => setState(() => completing = true)),
        if (completing)
          Container(
            margin: const EdgeInsets.only(top: 6),
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(color: C.mist, borderRadius: BorderRadius.circular(16)),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              const Text('최종 양도대금', style: TextStyle(fontWeight: FontWeight.w700, color: C.brand)),
              const SizedBox(height: 6),
              TextField(
                key: const Key('deal-price'),
                controller: price,
                keyboardType: TextInputType.number,
                onChanged: (_) => setState(() {}),
                decoration: const InputDecoration(hintText: '예: 2000', suffixText: '만 원'),
              ),
              if (priceNum > 0)
                Padding(
                  padding: const EdgeInsets.only(top: 6),
                  child: Text('중개료 — ${brokerageFees(priceNum).map((f) => '${payerLabel[f.payer]} ${formatWon(f.amountWon)}').join(' · ')}',
                      style: const TextStyle(fontSize: 13, color: C.sub)),
                ),
              const SizedBox(height: 8),
              Row(children: [
                Expanded(child: Btn('닫기', small: true, kind: BtnKind.ghost, onPressed: () => setState(() => completing = false))),
                const SizedBox(width: 8),
                Expanded(child: Btn('성사 확정', small: true, loading: busy == 'complete', onPressed: priceNum > 0 ? () => run('complete', {'dealPrice': priceNum}) : null)),
              ]),
            ]),
          ),
        TextButton(
          onPressed: () async {
            final ok = await showDialog<bool>(
              context: context,
              builder: (d) => AlertDialog(
                title: const Text('대화를 마칠까요?'),
                content: const Text('상대에게도 알려져요.'),
                actions: [
                  TextButton(onPressed: () => Navigator.pop(d, false), child: const Text('아니요')),
                  TextButton(onPressed: () => Navigator.pop(d, true), child: const Text('마치기', style: TextStyle(color: C.danger))),
                ],
              ),
            );
            if (ok == true) run('cancel');
          },
          child: const Text('대화 그만두기', style: TextStyle(fontSize: 12, color: C.sub, decoration: TextDecoration.underline)),
        ),
      ]),
    );
  }
}

class _Bubble extends StatelessWidget {
  final Message m;
  final bool mine;
  const _Bubble(this.m, {required this.mine});
  @override
  Widget build(BuildContext context) {
    if (m.kind == 'system') {
      return Container(
        margin: const EdgeInsets.symmetric(vertical: 6, horizontal: 16),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
        decoration: BoxDecoration(color: C.brand.withValues(alpha: 0.08), borderRadius: BorderRadius.circular(16)),
        child: Text(m.body, textAlign: TextAlign.center, style: const TextStyle(fontSize: 13, color: C.brand, height: 1.4)),
      );
    }
    final bubble = Container(
      constraints: BoxConstraints(maxWidth: MediaQuery.of(context).size.width * 0.72),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
      decoration: BoxDecoration(
        color: mine ? C.brand : Colors.white,
        borderRadius: BorderRadius.only(
          topLeft: const Radius.circular(18),
          topRight: const Radius.circular(18),
          bottomLeft: Radius.circular(mine ? 18 : 4),
          bottomRight: Radius.circular(mine ? 4 : 18),
        ),
      ),
      child: Text(m.body, style: TextStyle(fontSize: 15, color: mine ? Colors.white : C.ink, height: 1.4)),
    );
    final time = Text(timeLabel(m.createdAt), style: const TextStyle(fontSize: 11, color: C.sub));
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        mainAxisAlignment: mine ? MainAxisAlignment.end : MainAxisAlignment.start,
        crossAxisAlignment: CrossAxisAlignment.end,
        children: mine ? [time, const SizedBox(width: 6), bubble] : [bubble, const SizedBox(width: 6), time],
      ),
    );
  }
}
