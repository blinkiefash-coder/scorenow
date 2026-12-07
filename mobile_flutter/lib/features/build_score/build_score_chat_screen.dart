import 'dart:async';

import 'package:flutter/material.dart' hide Text;
import 'package:scorenow_mobile/core/app_text.dart';
import 'package:scorenow_mobile/core/api.dart';
import 'package:scorenow_mobile/core/app_services.dart';
import 'package:scorenow_mobile/core/theme.dart';
import 'package:scorenow_mobile/widgets/feedback_widgets.dart';

const _pollEvery = Duration(seconds: 3);

class _ChatMessage {
  _ChatMessage(Map<String, dynamic> json)
    : id = json['id'] as String? ?? '',
      senderType = json['sender_type'] as String? ?? 'system',
      text = json['message'] as String? ?? '',
      createdAt = DateTime.tryParse(json['created_at'] as String? ?? '');

  final String id;
  final String senderType;
  final String text;
  final DateTime? createdAt;

  bool get mine => senderType == 'customer';
  bool get system => senderType == 'system';
}

// Live chat with the Scorenow team, backed by the same conversations staff answer in the web desk.
class BuildScoreChatScreen extends StatefulWidget {
  const BuildScoreChatScreen({super.key});

  @override
  State<BuildScoreChatScreen> createState() => _BuildScoreChatScreenState();
}

class _BuildScoreChatScreenState extends State<BuildScoreChatScreen> {
  final _input = TextEditingController();
  final _scroll = ScrollController();
  String? _conversationId;
  List<_ChatMessage> _messages = const [];
  bool _loading = true;
  bool _sending = false;
  String _error = '';
  Timer? _poll;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _open());
  }

  @override
  void dispose() {
    _poll?.cancel();
    _input.dispose();
    _scroll.dispose();
    super.dispose();
  }

  ApiClient get _api => AppScope.of(context).api;
  String? get _token => AppScope.of(context).auth.customer?.token;

  Future<void> _open() async {
    try {
      final data = await _api.request(
        'POST',
        '/api/score-building/chat',
        token: _token,
      );
      _conversationId = data['conversationId'] as String?;
      await _refresh();
      _poll = Timer.periodic(_pollEvery, (_) => _refresh());
    } catch (caught) {
      if (mounted) setState(() => _error = caught.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _refresh() async {
    final id = _conversationId;
    if (id == null || !mounted) return;
    try {
      final data = await _api.request(
        'GET',
        '/api/neha/messages/$id',
        token: _token,
      );
      final list = (data['messages'] as List? ?? const [])
          .map((item) => _ChatMessage(item as Map<String, dynamic>))
          .toList();
      final grew = list.length != _messages.length;
      if (!mounted) return;
      setState(() {
        _messages = list;
        _error = '';
      });
      if (grew) _scrollToEnd();
    } catch (_) {
      // Keep the current thread on a failed poll; the next tick retries.
    }
  }

  void _scrollToEnd() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!_scroll.hasClients) return;
      _scroll.animateTo(
        _scroll.position.maxScrollExtent,
        duration: const Duration(milliseconds: 250),
        curve: Curves.easeOut,
      );
    });
  }

  Future<void> _send() async {
    final text = _input.text.trim();
    final id = _conversationId;
    if (text.isEmpty || id == null || _sending) return;
    setState(() => _sending = true);
    try {
      await _api.request(
        'POST',
        '/api/neha/send-message',
        token: _token,
        body: {'conversationId': id, 'message': text},
      );
      _input.clear();
      await _refresh();
    } on ApiException catch (caught) {
      if (mounted) setState(() => _error = caught.message);
    } catch (_) {
      if (mounted) setState(() => _error = 'Message not sent. Try again.');
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final expertReplied = _messages.any((m) => !m.mine && !m.system);
    return Scaffold(
      backgroundColor: AppColors.bg,
      appBar: AppBar(
        backgroundColor: Colors.white,
        surfaceTintColor: Colors.white,
        foregroundColor: AppColors.navy,
        elevation: 0,
        titleSpacing: 0,
        title: Row(
          children: [
            Stack(
              children: [
                Container(
                  width: 40,
                  height: 40,
                  padding: const EdgeInsets.all(4),
                  decoration: const BoxDecoration(
                    color: AppColors.sky,
                    shape: BoxShape.circle,
                  ),
                  child: Image.asset(
                    'assets/icons-3d/image-7e7a446b84557e61.png',
                  ),
                ),
                Positioned(
                  right: 0,
                  bottom: 0,
                  child: Container(
                    width: 12,
                    height: 12,
                    decoration: BoxDecoration(
                      color: AppColors.green,
                      shape: BoxShape.circle,
                      border: Border.all(color: Colors.white, width: 2),
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(width: 10),
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Scorenow expert',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                ),
                Text(
                  expertReplied
                      ? 'Live chat'
                      : 'Usually replies in a few minutes',
                  style: const TextStyle(
                    color: AppColors.muted,
                    fontSize: 12,
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ],
            ),
          ],
        ),
        bottom: const PreferredSize(
          preferredSize: Size.fromHeight(1),
          child: Divider(height: 1, color: AppColors.line),
        ),
      ),
      body: Column(
        children: [
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : _messages.isEmpty && _error.isNotEmpty
                ? Padding(
                    padding: const EdgeInsets.all(20),
                    child: ErrorBanner(message: _error, onRetry: _open),
                  )
                : ListView.builder(
                    controller: _scroll,
                    padding: const EdgeInsets.fromLTRB(14, 16, 14, 16),
                    itemCount: _messages.length,
                    itemBuilder: (context, i) {
                      final message = _messages[i];
                      final previous = i == 0 ? null : _messages[i - 1];
                      final newSender =
                          previous == null ||
                          previous.senderType != message.senderType;
                      return _Bubble(message: message, showName: newSender);
                    },
                  ),
          ),
          if (_error.isNotEmpty && _messages.isNotEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 14),
              child: Text(
                _error,
                style: const TextStyle(color: AppColors.red, fontSize: 12),
              ),
            ),
          _composer(),
        ],
      ),
    );
  }

  Widget _composer() {
    final bottom = MediaQuery.paddingOf(context).bottom;
    return Container(
      padding: EdgeInsets.fromLTRB(12, 10, 12, 10 + bottom),
      decoration: const BoxDecoration(
        color: Colors.white,
        border: Border(top: BorderSide(color: AppColors.line)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          Expanded(
            child: TextField(
              controller: _input,
              enabled: _conversationId != null,
              minLines: 1,
              maxLines: 4,
              maxLength: 2000,
              textCapitalization: TextCapitalization.sentences,
              decoration: InputDecoration(
                hintText: 'Type your message',
                counterText: '',
                filled: true,
                fillColor: AppColors.fieldFill,
                contentPadding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 12,
                ),
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(22),
                  borderSide: const BorderSide(color: AppColors.line),
                ),
                enabledBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(22),
                  borderSide: const BorderSide(color: AppColors.line),
                ),
                focusedBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(22),
                  borderSide: BorderSide(color: AppColors.blue),
                ),
              ),
              onSubmitted: (_) => _send(),
            ),
          ),
          const SizedBox(width: 8),
          Material(
            color: AppColors.blue,
            shape: const CircleBorder(),
            child: InkWell(
              customBorder: const CircleBorder(),
              onTap: _sending ? null : _send,
              child: SizedBox(
                width: 46,
                height: 46,
                child: _sending
                    ? const Padding(
                        padding: EdgeInsets.all(13),
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          color: Colors.white,
                        ),
                      )
                    : const Icon(
                        Icons.send_rounded,
                        color: Colors.white,
                        size: 20,
                      ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _Bubble extends StatelessWidget {
  const _Bubble({required this.message, required this.showName});

  final _ChatMessage message;
  final bool showName;

  @override
  Widget build(BuildContext context) {
    if (message.system) {
      return Padding(
        padding: const EdgeInsets.symmetric(vertical: 8),
        child: Center(
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
            decoration: BoxDecoration(
              color: AppColors.sky,
              borderRadius: BorderRadius.circular(AppRadius.pill),
            ),
            child: Text(
              message.text,
              textAlign: TextAlign.center,
              style: TextStyle(color: AppColors.blue, fontSize: 12),
            ),
          ),
        ),
      );
    }
    final mine = message.mine;
    final time = message.createdAt?.toLocal();
    final stamp = time == null
        ? ''
        : '${time.hour % 12 == 0 ? 12 : time.hour % 12}:${time.minute.toString().padLeft(2, '0')} ${time.hour < 12 ? 'am' : 'pm'}';
    return Padding(
      padding: EdgeInsets.only(top: showName ? 10 : 3),
      child: Column(
        crossAxisAlignment: mine
            ? CrossAxisAlignment.end
            : CrossAxisAlignment.start,
        children: [
          if (showName && !mine)
            const Padding(
              padding: EdgeInsets.only(left: 4, bottom: 3),
              child: Text(
                'Scorenow expert',
                style: TextStyle(
                  color: AppColors.muted,
                  fontSize: 11,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ConstrainedBox(
            constraints: BoxConstraints(
              maxWidth: MediaQuery.sizeOf(context).width * 0.75,
            ),
            child: Container(
              padding: const EdgeInsets.fromLTRB(14, 10, 14, 8),
              decoration: BoxDecoration(
                color: mine ? AppColors.blue : Colors.white,
                borderRadius: BorderRadius.only(
                  topLeft: const Radius.circular(18),
                  topRight: const Radius.circular(18),
                  bottomLeft: Radius.circular(mine ? 18 : 4),
                  bottomRight: Radius.circular(mine ? 4 : 18),
                ),
                border: mine ? null : Border.all(color: AppColors.line),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Text(
                    message.text,
                    style: TextStyle(
                      color: mine ? Colors.white : AppColors.navy,
                      fontSize: 14,
                      height: 1.35,
                    ),
                  ),
                  if (stamp.isNotEmpty) ...[
                    const SizedBox(height: 3),
                    Text(
                      stamp,
                      style: TextStyle(
                        color: mine
                            ? const Color(0xB3FFFFFF)
                            : AppColors.placeholder,
                        fontSize: 10,
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
